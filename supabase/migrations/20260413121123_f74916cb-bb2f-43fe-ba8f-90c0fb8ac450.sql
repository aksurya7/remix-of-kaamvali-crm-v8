ALTER TABLE public.contracts ADD COLUMN IF NOT EXISTS renewal_of uuid;
ALTER TABLE public.contracts ADD COLUMN IF NOT EXISTS template_type text DEFAULT 'custom';