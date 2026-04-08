
-- Add pet_counts jsonb to client_requirements
ALTER TABLE public.client_requirements ADD COLUMN IF NOT EXISTS pet_counts jsonb DEFAULT '{}'::jsonb;

-- Create client_maid_assignments table
CREATE TABLE public.client_maid_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL,
  maid_id uuid NOT NULL,
  service_type text,
  agreed_salary integer DEFAULT 0,
  start_date date DEFAULT CURRENT_DATE,
  end_date date,
  status text DEFAULT 'active',
  notes text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.client_maid_assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anon can manage assignments" ON public.client_maid_assignments FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Auth can manage assignments" ON public.client_maid_assignments FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Create profile_shares table
CREATE TABLE public.profile_shares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  maid_id uuid NOT NULL,
  client_id uuid NOT NULL,
  shared_by text DEFAULT 'Admin',
  status text DEFAULT 'shared',
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE public.profile_shares ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anon can manage profile_shares" ON public.profile_shares FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Auth can manage profile_shares" ON public.profile_shares FOR ALL TO authenticated USING (true) WITH CHECK (true);
