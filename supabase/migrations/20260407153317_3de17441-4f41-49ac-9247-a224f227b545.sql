
ALTER TABLE public.clients 
  ADD COLUMN IF NOT EXISTS work_type text DEFAULT 'full_time';

ALTER TABLE public.maids
  ADD COLUMN IF NOT EXISTS referral_source_type text,
  ADD COLUMN IF NOT EXISTS referral_entity_id uuid,
  ADD COLUMN IF NOT EXISTS agency_name text,
  ADD COLUMN IF NOT EXISTS lead_source_detail text;
