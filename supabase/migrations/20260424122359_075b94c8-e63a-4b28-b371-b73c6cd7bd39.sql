ALTER TABLE public.maids ADD COLUMN IF NOT EXISTS partner_gender text;
ALTER TABLE public.maids ADD COLUMN IF NOT EXISTS partner_aadhaar_number text;
ALTER TABLE public.maids ADD COLUMN IF NOT EXISTS partner_documents jsonb DEFAULT '[]'::jsonb;