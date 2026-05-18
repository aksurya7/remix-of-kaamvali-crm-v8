
-- Add flag columns to all vocabulary tables
DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'pipeline_stages','service_categories','work_types','religions','communities',
    'genders','lead_sources','salary_presets','hold_reasons','lost_reasons',
    'cuisines','dishes','custom_skills'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS is_system boolean NOT NULL DEFAULT false', t);
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS is_locked boolean NOT NULL DEFAULT false', t);
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS is_default boolean NOT NULL DEFAULT false', t);
  END LOOP;
END $$;

-- Create reason_catalog table
CREATE TABLE IF NOT EXISTS public.reason_catalog (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL,
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  is_system boolean NOT NULL DEFAULT false,
  is_locked boolean NOT NULL DEFAULT false,
  is_default boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(category, name)
);

ALTER TABLE public.reason_catalog ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read reason_catalog" ON public.reason_catalog FOR SELECT USING (true);
CREATE POLICY "Auth can manage reason_catalog" ON public.reason_catalog FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Generic protection trigger function
CREATE OR REPLACE FUNCTION public.protect_system_rows()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF COALESCE(OLD.is_system, false) THEN
      RAISE EXCEPTION 'Cannot delete system-protected value "%"', COALESCE(OLD.name, OLD.id::text)
        USING HINT = 'This is a core platform value. You can deactivate it instead.';
    END IF;
    RETURN OLD;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF COALESCE(OLD.is_locked, false) AND NEW.name IS DISTINCT FROM OLD.name THEN
      RAISE EXCEPTION 'Cannot rename locked value "%"', OLD.name
        USING HINT = 'This name is locked. You can change sort order or active status.';
    END IF;
    RETURN NEW;
  END IF;
  RETURN NEW;
END $$;

-- Attach protection trigger to each table
DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'pipeline_stages','service_categories','work_types','religions','communities',
    'genders','lead_sources','salary_presets','hold_reasons','lost_reasons',
    'cuisines','dishes','custom_skills','reason_catalog'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_protect_system_%I ON public.%I', t, t);
    EXECUTE format('CREATE TRIGGER trg_protect_system_%I BEFORE UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.protect_system_rows()', t, t);
  END LOOP;
END $$;

-- Partial unique indexes for is_default per scope
CREATE UNIQUE INDEX IF NOT EXISTS uniq_default_religion ON public.religions (is_default) WHERE is_default = true;
CREATE UNIQUE INDEX IF NOT EXISTS uniq_default_gender ON public.genders (is_default) WHERE is_default = true;
CREATE UNIQUE INDEX IF NOT EXISTS uniq_default_work_type ON public.work_types (is_default) WHERE is_default = true;
CREATE UNIQUE INDEX IF NOT EXISTS uniq_default_service ON public.service_categories (is_default) WHERE is_default = true;
CREATE UNIQUE INDEX IF NOT EXISTS uniq_default_pipeline_per_cat ON public.pipeline_stages (category) WHERE is_default = true;
CREATE UNIQUE INDEX IF NOT EXISTS uniq_default_lead_source_per_cat ON public.lead_sources (category) WHERE is_default = true;
CREATE UNIQUE INDEX IF NOT EXISTS uniq_default_hold_reason ON public.hold_reasons (is_default) WHERE is_default = true;
CREATE UNIQUE INDEX IF NOT EXISTS uniq_default_lost_reason ON public.lost_reasons (is_default) WHERE is_default = true;
CREATE UNIQUE INDEX IF NOT EXISTS uniq_default_reason_per_cat ON public.reason_catalog (category) WHERE is_default = true;

-- Unique constraints for safe upserts during seeding
CREATE UNIQUE INDEX IF NOT EXISTS uniq_pipeline_stages_name ON public.pipeline_stages (name);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_service_categories_key ON public.service_categories (key);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_work_types_key ON public.work_types (key);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_religions_name ON public.religions (name);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_genders_name ON public.genders (name);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_lead_sources_name_cat ON public.lead_sources (name, category);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_hold_reasons_name ON public.hold_reasons (name);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_lost_reasons_name ON public.lost_reasons (name);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_cuisines_name_svc ON public.cuisines (name, service_key);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_salary_presets_wt_amt ON public.salary_presets (work_type, amount);
