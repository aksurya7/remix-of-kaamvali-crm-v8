ALTER TABLE public.contracts ADD COLUMN IF NOT EXISTS payment_mode text;
ALTER TABLE public.contracts ADD COLUMN IF NOT EXISTS transaction_id text;
ALTER TABLE public.contracts ADD COLUMN IF NOT EXISTS payment_screenshot_url text;