
-- PHASE SHARE.1 — Secure share token architecture

-- 1. Extend company_settings with public-sharing config
ALTER TABLE public.company_settings
  ADD COLUMN IF NOT EXISTS public_share_default_days int NOT NULL DEFAULT 7,
  ADD COLUMN IF NOT EXISTS public_visibility_allowlist jsonb NOT NULL DEFAULT
    '["name","photo_url","age","gender","religion","community","languages","services","primary_service","skills","work_type","work_hours","experience_years","salary_min","salary_max","work_area","available_now","joining_urgency","cook_details"]'::jsonb,
  ADD COLUMN IF NOT EXISTS cta_whatsapp_enabled bool NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS cta_call_enabled bool NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS contact_routing text NOT NULL DEFAULT 'agency',
  ADD COLUMN IF NOT EXISTS whatsapp_template text,
  ADD COLUMN IF NOT EXISTS pixel_meta_id text,
  ADD COLUMN IF NOT EXISTS gtm_id text,
  ADD COLUMN IF NOT EXISTS pdf_share_roles text[] NOT NULL DEFAULT ARRAY['admin','manager_head']::text[];

-- 2. New canonical share table
CREATE TABLE IF NOT EXISTS public.maid_profile_shares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token text NOT NULL UNIQUE,
  slug text NOT NULL DEFAULT '',
  maid_id uuid NOT NULL,
  client_id uuid,
  shared_by_user_id uuid,
  shared_by_name text NOT NULL DEFAULT 'Admin',
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  revoked_at timestamptz,
  last_viewed_at timestamptz,
  views_count int NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'active', -- active | expired | revoked
  pdf_enabled bool NOT NULL DEFAULT false,
  visibility_snapshot jsonb NOT NULL DEFAULT '[]'::jsonb,
  cta_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  tracking_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  whatsapp_template_snapshot text,
  contact_routing_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_mps_maid ON public.maid_profile_shares(maid_id);
CREATE INDEX IF NOT EXISTS idx_mps_client ON public.maid_profile_shares(client_id);
CREATE INDEX IF NOT EXISTS idx_mps_expires ON public.maid_profile_shares(expires_at);
CREATE INDEX IF NOT EXISTS idx_mps_status ON public.maid_profile_shares(status);

ALTER TABLE public.maid_profile_shares ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Auth can manage maid_profile_shares"
  ON public.maid_profile_shares FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

-- 3. View-log table for future rate-limiting (insert-only by edge fn)
CREATE TABLE IF NOT EXISTS public.public_share_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  share_id uuid NOT NULL,
  viewed_at timestamptz NOT NULL DEFAULT now(),
  ip_hash text,
  user_agent text,
  referrer text
);
CREATE INDEX IF NOT EXISTS idx_psv_share ON public.public_share_views(share_id);
ALTER TABLE public.public_share_views ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Auth can view public_share_views"
  ON public.public_share_views FOR SELECT TO authenticated USING (true);
-- No insert policy → only service role (edge fn) can insert.

-- 4. Atomic counter RPC for times_shared
CREATE OR REPLACE FUNCTION public.increment_maid_shared(_maid_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.maids
     SET times_shared = COALESCE(times_shared, 0) + 1,
         updated_at = now()
   WHERE id = _maid_id;
END;
$$;

-- 5. Atomic increment for share views (called by edge fn)
CREATE OR REPLACE FUNCTION public.increment_share_view(_share_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.maid_profile_shares
     SET views_count = COALESCE(views_count, 0) + 1,
         last_viewed_at = now()
   WHERE id = _share_id;
END;
$$;

-- 6. Lifecycle sweeper (called by cron later; safe to call manually)
CREATE OR REPLACE FUNCTION public.sweep_expired_shares()
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE updated int;
BEGIN
  UPDATE public.maid_profile_shares
     SET status = 'expired'
   WHERE status = 'active'
     AND expires_at < now();
  GET DIAGNOSTICS updated = ROW_COUNT;
  RETURN updated;
END;
$$;
