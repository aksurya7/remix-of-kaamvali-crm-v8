ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS primary_service text;
ALTER TABLE public.maids ADD COLUMN IF NOT EXISTS primary_service text;