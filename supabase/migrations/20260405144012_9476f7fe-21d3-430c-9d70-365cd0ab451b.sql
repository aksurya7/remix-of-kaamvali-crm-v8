
-- Activity logs table for employee tracking
CREATE TABLE public.activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_name text NOT NULL DEFAULT 'System',
  action_type text NOT NULL,
  description text,
  related_entity_type text,
  related_entity_id uuid,
  metadata jsonb DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- RLS
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anon can view logs" ON public.activity_logs FOR SELECT TO anon USING (true);
CREATE POLICY "Anon can insert logs" ON public.activity_logs FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Authenticated can view logs" ON public.activity_logs FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated can insert logs" ON public.activity_logs FOR INSERT TO authenticated WITH CHECK (true);

-- Index for filtering
CREATE INDEX idx_activity_logs_action ON public.activity_logs (action_type);
CREATE INDEX idx_activity_logs_created ON public.activity_logs (created_at DESC);

-- Add sharing_settings to company_settings
ALTER TABLE public.company_settings
  ADD COLUMN IF NOT EXISTS sharing_enabled boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS public_fields jsonb DEFAULT '{"name":true,"location":true,"skills":true,"salary":true,"photo":true,"experience":true}'::jsonb,
  ADD COLUMN IF NOT EXISTS company_phone text DEFAULT '',
  ADD COLUMN IF NOT EXISTS export_enabled boolean DEFAULT true;
