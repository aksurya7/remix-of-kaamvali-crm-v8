ALTER TABLE public.maids
  ADD COLUMN IF NOT EXISTS available_now boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS available_from date,
  ADD COLUMN IF NOT EXISTS already_working boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS current_salary integer,
  ADD COLUMN IF NOT EXISTS joining_urgency text,
  ADD COLUMN IF NOT EXISTS salary_negotiable boolean DEFAULT true;