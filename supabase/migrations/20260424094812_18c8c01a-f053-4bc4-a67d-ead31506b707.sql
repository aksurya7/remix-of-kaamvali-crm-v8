
ALTER TABLE public.maids
  ADD COLUMN IF NOT EXISTS worker_type text DEFAULT 'single_female',
  ADD COLUMN IF NOT EXISTS partner_name text,
  ADD COLUMN IF NOT EXISTS partner_age integer,
  ADD COLUMN IF NOT EXISTS partner_phone text,
  ADD COLUMN IF NOT EXISTS partner_skills text[] DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS both_live_in boolean DEFAULT false;

ALTER TABLE public.client_requirements
  ADD COLUMN IF NOT EXISTS needs_worker_type text DEFAULT 'either';
