ALTER TABLE public.maids ADD COLUMN IF NOT EXISTS partner_skills_detailed jsonb DEFAULT '{}'::jsonb;
ALTER TABLE public.maids ADD COLUMN IF NOT EXISTS partner_experience_years integer;
ALTER TABLE public.maids ADD COLUMN IF NOT EXISTS partner_languages text[] DEFAULT '{}'::text[];
ALTER TABLE public.maids ADD COLUMN IF NOT EXISTS partner_driving_license boolean DEFAULT false;