-- Add structured address columns to maids and clients (additive, nullable, backward-compatible)
ALTER TABLE public.maids
  ADD COLUMN IF NOT EXISTS address_flat text,
  ADD COLUMN IF NOT EXISTS address_building text,
  ADD COLUMN IF NOT EXISTS address_landmark text,
  ADD COLUMN IF NOT EXISTS address_area text,
  ADD COLUMN IF NOT EXISTS address_city text,
  ADD COLUMN IF NOT EXISTS address_state text,
  ADD COLUMN IF NOT EXISTS address_pincode text;

ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS address_flat text,
  ADD COLUMN IF NOT EXISTS address_building text,
  ADD COLUMN IF NOT EXISTS address_landmark text,
  ADD COLUMN IF NOT EXISTS address_area text,
  ADD COLUMN IF NOT EXISTS address_city text,
  ADD COLUMN IF NOT EXISTS address_state text,
  ADD COLUMN IF NOT EXISTS address_pincode text;

-- Helpful index for pincode lookups
CREATE INDEX IF NOT EXISTS idx_maids_address_pincode ON public.maids(address_pincode) WHERE address_pincode IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_clients_address_pincode ON public.clients(address_pincode) WHERE address_pincode IS NOT NULL;