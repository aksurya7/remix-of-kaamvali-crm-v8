ALTER TABLE public.maids
  ADD COLUMN IF NOT EXISTS acceptable_work_types text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS acceptable_work_hours text[] NOT NULL DEFAULT '{}'::text[];

CREATE INDEX IF NOT EXISTS idx_maids_acceptable_work_types ON public.maids USING GIN (acceptable_work_types);
CREATE INDEX IF NOT EXISTS idx_maids_acceptable_work_hours ON public.maids USING GIN (acceptable_work_hours);