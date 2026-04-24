-- Phase 1: backend duplicate prevention
-- Partial unique indexes that ignore soft-deleted rows and NULLs.

CREATE UNIQUE INDEX IF NOT EXISTS maids_phone_unique_active
  ON public.maids (phone)
  WHERE deleted_at IS NULL AND phone IS NOT NULL AND phone <> '';

CREATE UNIQUE INDEX IF NOT EXISTS clients_phone_unique_active
  ON public.clients (phone)
  WHERE deleted_at IS NULL AND phone IS NOT NULL AND phone <> '';

CREATE UNIQUE INDEX IF NOT EXISTS maids_aadhaar_unique_active
  ON public.maids (aadhaar_number)
  WHERE deleted_at IS NULL AND aadhaar_number IS NOT NULL AND aadhaar_number <> '';

CREATE UNIQUE INDEX IF NOT EXISTS maids_partner_aadhaar_unique_active
  ON public.maids (partner_aadhaar_number)
  WHERE deleted_at IS NULL AND partner_aadhaar_number IS NOT NULL AND partner_aadhaar_number <> '';
