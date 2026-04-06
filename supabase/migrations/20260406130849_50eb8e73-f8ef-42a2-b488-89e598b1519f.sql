
-- Add lead qualification and contract fields to clients
ALTER TABLE public.clients 
  ADD COLUMN IF NOT EXISTS lead_type text DEFAULT 'unknown',
  ADD COLUMN IF NOT EXISTS ready_to_pay boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS contract_offer_amount integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS lead_score integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS score_note text,
  ADD COLUMN IF NOT EXISTS pipeline_stage text DEFAULT 'fresh',
  ADD COLUMN IF NOT EXISTS lost_reason text,
  ADD COLUMN IF NOT EXISTS enrolled_status text DEFAULT 'not_enrolled',
  ADD COLUMN IF NOT EXISTS contract_start_date date,
  ADD COLUMN IF NOT EXISTS contract_end_date date,
  ADD COLUMN IF NOT EXISTS contract_document_url text,
  ADD COLUMN IF NOT EXISTS payment_details text,
  ADD COLUMN IF NOT EXISTS payment_mode text,
  ADD COLUMN IF NOT EXISTS assigned_to text;

-- Create change_logs table for tracking all edits
CREATE TABLE public.change_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  field_name text NOT NULL,
  old_value text,
  new_value text,
  changed_by text NOT NULL DEFAULT 'Admin',
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.change_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anon can insert change_logs" ON public.change_logs FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Anon can view change_logs" ON public.change_logs FOR SELECT TO anon USING (true);
CREATE POLICY "Auth can insert change_logs" ON public.change_logs FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Auth can view change_logs" ON public.change_logs FOR SELECT TO authenticated USING (true);

-- Create pipeline_stages table for admin-configurable stages
CREATE TABLE public.pipeline_stages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text NOT NULL DEFAULT 'active',
  sort_order integer NOT NULL DEFAULT 0,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.pipeline_stages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anon can manage pipeline_stages" ON public.pipeline_stages FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Auth can manage pipeline_stages" ON public.pipeline_stages FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Seed default pipeline stages
INSERT INTO public.pipeline_stages (name, category, sort_order, is_default) VALUES
  ('Fresh', 'initial', 0, true),
  ('Ringing Not Responding', 'active', 1, true),
  ('On Hold', 'active', 2, true),
  ('Active Follow-up', 'active', 3, true),
  ('Profile Sent', 'active', 4, true),
  ('Interview Scheduled', 'active', 5, true),
  ('Interview Done', 'active', 6, true),
  ('Trial Scheduled', 'active', 7, true),
  ('Trial Completed', 'active', 8, true),
  ('Won', 'closed', 9, true),
  ('Lost', 'closed', 10, true);
