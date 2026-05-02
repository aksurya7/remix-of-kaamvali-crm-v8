-- Role permissions table
CREATE TABLE public.role_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role text NOT NULL UNIQUE,
  can_import boolean NOT NULL DEFAULT false,
  can_export boolean NOT NULL DEFAULT false,
  allowed_profile_ids jsonb NOT NULL DEFAULT '[]'::jsonb, -- empty = all allowed
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone auth can read role_permissions"
  ON public.role_permissions FOR SELECT TO authenticated USING (true);
CREATE POLICY "Anon can read role_permissions"
  ON public.role_permissions FOR SELECT TO anon USING (true);
CREATE POLICY "Admins manage role_permissions"
  ON public.role_permissions FOR ALL TO authenticated
  USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
CREATE POLICY "Anon manage role_permissions (dev bypass)"
  ON public.role_permissions FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE TRIGGER role_permissions_updated_at
  BEFORE UPDATE ON public.role_permissions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Seed defaults
INSERT INTO public.role_permissions (role, can_import, can_export) VALUES
  ('admin', true, true),
  ('manager_head', false, true),
  ('manager', false, true),
  ('caller', false, false);

-- Export jobs table
CREATE TABLE public.export_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity text NOT NULL CHECK (entity IN ('maids','clients','requirements')),
  profile_id text,
  profile_name text,
  status text NOT NULL DEFAULT 'processing' CHECK (status IN ('processing','ready','failed')),
  file_url text,
  file_path text,
  row_count integer NOT NULL DEFAULT 0,
  error_message text,
  created_by text NOT NULL DEFAULT 'System',
  created_by_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

ALTER TABLE public.export_jobs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Auth read export_jobs"
  ON public.export_jobs FOR SELECT TO authenticated USING (true);
CREATE POLICY "Auth insert export_jobs"
  ON public.export_jobs FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Auth update export_jobs"
  ON public.export_jobs FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Anon manage export_jobs"
  ON public.export_jobs FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE INDEX idx_export_jobs_created_at ON public.export_jobs (created_at DESC);

-- Storage bucket for exports
INSERT INTO storage.buckets (id, name, public) VALUES ('exports', 'exports', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read exports bucket"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'exports');

CREATE POLICY "Auth upload exports"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'exports');

CREATE POLICY "Anon upload exports (dev)"
  ON storage.objects FOR INSERT TO anon
  WITH CHECK (bucket_id = 'exports');
