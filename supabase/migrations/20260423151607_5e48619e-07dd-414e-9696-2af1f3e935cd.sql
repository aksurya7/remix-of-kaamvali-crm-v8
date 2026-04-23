-- Phase 1: Additive columns on maids
ALTER TABLE public.maids
  ADD COLUMN IF NOT EXISTS marital_status text,
  ADD COLUMN IF NOT EXISTS divorce_notes text,
  ADD COLUMN IF NOT EXISTS salary_min integer,
  ADD COLUMN IF NOT EXISTS salary_max integer;

-- Phase 1: Additive columns on clients
ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS marital_status text,
  ADD COLUMN IF NOT EXISTS lead_source text,
  ADD COLUMN IF NOT EXISTS lead_source_detail text;

-- Salary presets master table
CREATE TABLE IF NOT EXISTS public.salary_presets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  work_type text NOT NULL,
  amount integer NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (work_type, amount)
);

ALTER TABLE public.salary_presets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read salary_presets" ON public.salary_presets FOR SELECT USING (true);
CREATE POLICY "Anon can manage salary_presets" ON public.salary_presets FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Auth can manage salary_presets" ON public.salary_presets FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Lead sources master table
CREATE TABLE IF NOT EXISTS public.lead_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text NOT NULL DEFAULT 'both',
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (name, category)
);

ALTER TABLE public.lead_sources ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read lead_sources" ON public.lead_sources FOR SELECT USING (true);
CREATE POLICY "Anon can manage lead_sources" ON public.lead_sources FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Auth can manage lead_sources" ON public.lead_sources FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Seed salary presets: part_time 500..10000 step 500
INSERT INTO public.salary_presets (work_type, amount, sort_order)
SELECT 'part_time', amt, ((amt/500)::int)
FROM generate_series(500, 10000, 500) AS amt
ON CONFLICT (work_type, amount) DO NOTHING;

-- Seed salary presets: full_time 10000..40000 step 500
INSERT INTO public.salary_presets (work_type, amount, sort_order)
SELECT 'full_time', amt, ((amt/500)::int)
FROM generate_series(10000, 40000, 500) AS amt
ON CONFLICT (work_type, amount) DO NOTHING;

-- Seed salary presets: live_in 8000..40000 step 1000
INSERT INTO public.salary_presets (work_type, amount, sort_order)
SELECT 'live_in', amt, ((amt/1000)::int)
FROM generate_series(8000, 40000, 1000) AS amt
ON CONFLICT (work_type, amount) DO NOTHING;

-- Seed lead sources
INSERT INTO public.lead_sources (name, category, sort_order) VALUES
  ('Job Hai', 'maid', 1),
  ('WorkIndia', 'maid', 2),
  ('Reference', 'both', 3),
  ('OLX', 'maid', 4),
  ('Walk-in', 'both', 5),
  ('Existing Maid', 'maid', 6),
  ('Meta Ads', 'client', 7),
  ('Instagram', 'client', 8),
  ('Facebook', 'client', 9),
  ('WhatsApp Ad', 'client', 10),
  ('Google', 'client', 11),
  ('Other', 'both', 99)
ON CONFLICT (name, category) DO NOTHING;