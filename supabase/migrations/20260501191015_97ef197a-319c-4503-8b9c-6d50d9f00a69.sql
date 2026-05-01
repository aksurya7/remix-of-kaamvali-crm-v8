ALTER TABLE public.company_settings
ADD COLUMN IF NOT EXISTS export_field_profiles jsonb NOT NULL DEFAULT '[]'::jsonb;