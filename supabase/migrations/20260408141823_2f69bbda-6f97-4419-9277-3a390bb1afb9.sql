
ALTER TABLE public.client_requirements ADD COLUMN IF NOT EXISTS has_pets boolean DEFAULT false;
ALTER TABLE public.client_requirements ADD COLUMN IF NOT EXISTS pet_types text[] DEFAULT '{}'::text[];
ALTER TABLE public.client_requirements ADD COLUMN IF NOT EXISTS pet_count integer DEFAULT 0;
ALTER TABLE public.client_requirements ADD COLUMN IF NOT EXISTS baby_age text;
ALTER TABLE public.maids ADD COLUMN IF NOT EXISTS pet_friendly boolean DEFAULT false;
ALTER TABLE public.maids ADD COLUMN IF NOT EXISTS pet_types_handled text[] DEFAULT '{}'::text[];
