
-- 1. Partial unique indexes on phone (excluding soft-deleted)
CREATE UNIQUE INDEX IF NOT EXISTS clients_phone_unique_active
  ON public.clients (phone)
  WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS maids_phone_unique_active
  ON public.maids (phone)
  WHERE deleted_at IS NULL;

-- 2. Partial unique index on aadhaar_number for maids (only when present)
CREATE UNIQUE INDEX IF NOT EXISTS maids_aadhaar_unique_active
  ON public.maids (aadhaar_number)
  WHERE deleted_at IS NULL AND aadhaar_number IS NOT NULL AND aadhaar_number <> '';

-- 3. Add corrected_value column to field_suggestions for admin spelling-correction before approval
ALTER TABLE public.field_suggestions
  ADD COLUMN IF NOT EXISTS corrected_value text;
