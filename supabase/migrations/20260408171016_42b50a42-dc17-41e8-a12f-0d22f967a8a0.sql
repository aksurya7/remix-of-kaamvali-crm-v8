
-- Add trial and hire tracking fields to profile_shares
ALTER TABLE public.profile_shares
  ADD COLUMN IF NOT EXISTS trial_scheduled boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS trial_days integer,
  ADD COLUMN IF NOT EXISTS trial_start_date date,
  ADD COLUMN IF NOT EXISTS trial_end_date date,
  ADD COLUMN IF NOT EXISTS trial_status text DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS trial_notes text,
  ADD COLUMN IF NOT EXISTS hired_as text,
  ADD COLUMN IF NOT EXISTS rejection_reason text,
  ADD COLUMN IF NOT EXISTS status_reason text,
  ADD COLUMN IF NOT EXISTS status_history jsonb DEFAULT '[]'::jsonb;
