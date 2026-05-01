CREATE TABLE IF NOT EXISTS public.import_logs (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  entity text NOT NULL CHECK (entity IN ('maid', 'client')),
  rows_total integer NOT NULL DEFAULT 0,
  rows_success integer NOT NULL DEFAULT 0,
  rows_failed integer NOT NULL DEFAULT 0,
  rows_updated integer NOT NULL DEFAULT 0,
  suggestions_logged integer NOT NULL DEFAULT 0,
  created_by text NOT NULL DEFAULT 'System',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.import_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anon can manage import_logs"
ON public.import_logs FOR ALL TO anon
USING (true) WITH CHECK (true);

CREATE POLICY "Auth can manage import_logs"
ON public.import_logs FOR ALL TO authenticated
USING (true) WITH CHECK (true);

CREATE INDEX IF NOT EXISTS idx_import_logs_created_at ON public.import_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_import_logs_entity ON public.import_logs (entity);