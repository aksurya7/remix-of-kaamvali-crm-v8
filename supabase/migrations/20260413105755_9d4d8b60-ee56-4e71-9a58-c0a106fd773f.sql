ALTER TABLE public.client_requirements ADD COLUMN IF NOT EXISTS pipeline_stage text DEFAULT 'Fresh';
ALTER TABLE public.client_requirements ADD COLUMN IF NOT EXISTS pipeline_reason text;