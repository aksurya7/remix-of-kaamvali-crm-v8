ALTER TABLE public.client_requirements
  ADD COLUMN IF NOT EXISTS duration_value integer,
  ADD COLUMN IF NOT EXISTS duration_unit text,
  ADD COLUMN IF NOT EXISTS need_by_date date,
  ADD COLUMN IF NOT EXISTS lead_heat text,
  ADD COLUMN IF NOT EXISTS lead_type text,
  ADD COLUMN IF NOT EXISTS start_time time,
  ADD COLUMN IF NOT EXISTS end_time time;

COMMENT ON COLUMN public.client_requirements.duration_value IS 'Numeric value paired with duration_unit (e.g. 3 + month)';
COMMENT ON COLUMN public.client_requirements.duration_unit IS 'day | week | month | year | flexible';
COMMENT ON COLUMN public.client_requirements.need_by_date IS 'Optional target start date for hire';
COMMENT ON COLUMN public.client_requirements.lead_heat IS 'hot | warm | just_asking - per requirement';
COMMENT ON COLUMN public.client_requirements.lead_type IS 'legit | not_legit | unknown - per requirement (caller decision, never auto-set)';
COMMENT ON COLUMN public.client_requirements.start_time IS 'Daily work start time';
COMMENT ON COLUMN public.client_requirements.end_time IS 'Daily work end time';