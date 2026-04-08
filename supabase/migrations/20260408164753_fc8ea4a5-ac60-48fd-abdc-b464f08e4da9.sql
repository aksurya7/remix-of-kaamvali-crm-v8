
-- Replacement tracking table
CREATE TABLE public.client_replacements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL,
  old_maid_id uuid,
  new_maid_id uuid,
  share_id uuid REFERENCES public.profile_shares(id) ON DELETE SET NULL,
  replacement_date date DEFAULT CURRENT_DATE,
  reason text,
  requested_by text DEFAULT 'Client',
  satisfaction_rating integer CHECK (satisfaction_rating >= 1 AND satisfaction_rating <= 5),
  cost_impact integer DEFAULT 0,
  days_since_last_replacement integer DEFAULT 0,
  notes text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.client_replacements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anon can manage client_replacements" ON public.client_replacements FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Auth can manage client_replacements" ON public.client_replacements FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Add replacement limits to clients
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS max_replacements integer DEFAULT 3;
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS replacements_used integer DEFAULT 0;
