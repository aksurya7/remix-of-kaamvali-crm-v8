
ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS hold_reason text,
  ADD COLUMN IF NOT EXISTS pref_age_min integer,
  ADD COLUMN IF NOT EXISTS pref_age_max integer,
  ADD COLUMN IF NOT EXISTS pref_religion text,
  ADD COLUMN IF NOT EXISTS pref_caste text,
  ADD COLUMN IF NOT EXISTS pref_locations text[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS pref_experience text DEFAULT 'any',
  ADD COLUMN IF NOT EXISTS pref_experience_years integer;
