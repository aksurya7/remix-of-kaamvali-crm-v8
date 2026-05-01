ALTER TABLE public.company_settings
ADD COLUMN IF NOT EXISTS export_field_config jsonb NOT NULL DEFAULT '{}'::jsonb;