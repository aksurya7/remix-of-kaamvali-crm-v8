
ALTER TABLE public.contracts ADD COLUMN IF NOT EXISTS cancel_reason text;
ALTER TABLE public.contracts ADD COLUMN IF NOT EXISTS cancelled_at timestamp with time zone;
