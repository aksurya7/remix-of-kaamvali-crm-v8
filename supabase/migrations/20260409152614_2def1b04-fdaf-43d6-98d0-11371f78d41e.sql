ALTER TABLE public.client_requirements
  ADD COLUMN IF NOT EXISTS skills jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS cook_details jsonb DEFAULT NULL;