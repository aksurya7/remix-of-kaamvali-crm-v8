ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS date_of_birth date;
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS marriage_anniversary date;
ALTER TABLE public.maids ADD COLUMN IF NOT EXISTS date_of_birth date;
ALTER TABLE public.maids ADD COLUMN IF NOT EXISTS marriage_anniversary date;