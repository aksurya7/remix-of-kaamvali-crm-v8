
ALTER TABLE maids ADD COLUMN IF NOT EXISTS email text;
ALTER TABLE maids ADD COLUMN IF NOT EXISTS aadhaar_number text;
CREATE UNIQUE INDEX IF NOT EXISTS maids_aadhaar_unique ON maids (aadhaar_number) WHERE aadhaar_number IS NOT NULL;

ALTER TABLE clients ADD COLUMN IF NOT EXISTS email text;

CREATE TABLE IF NOT EXISTS public.client_requirements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid REFERENCES public.clients(id) ON DELETE CASCADE NOT NULL,
  service_type text NOT NULL,
  location text NOT NULL DEFAULT '',
  budget_min integer NOT NULL DEFAULT 0,
  budget_max integer NOT NULL DEFAULT 0,
  hours_needed text NOT NULL DEFAULT '8',
  work_type text NOT NULL DEFAULT 'full_time',
  status text NOT NULL DEFAULT 'open',
  assigned_maid_id uuid,
  notes text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.client_requirements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anon can manage client_requirements" ON public.client_requirements FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Auth can manage client_requirements" ON public.client_requirements FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.revenue_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  requirement_id uuid REFERENCES public.client_requirements(id) ON DELETE SET NULL,
  amount integer NOT NULL DEFAULT 0,
  payment_date date NOT NULL DEFAULT CURRENT_DATE,
  payment_type text NOT NULL DEFAULT 'other',
  notes text,
  created_by text NOT NULL DEFAULT 'Admin',
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.revenue_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anon can manage revenue_entries" ON public.revenue_entries FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Auth can manage revenue_entries" ON public.revenue_entries FOR ALL TO authenticated USING (true) WITH CHECK (true);
