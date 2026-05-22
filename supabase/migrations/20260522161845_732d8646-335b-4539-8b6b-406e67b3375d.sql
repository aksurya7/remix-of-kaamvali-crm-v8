
CREATE TABLE IF NOT EXISTS public.edit_reasons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL DEFAULT 'general',
  label text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  is_system boolean NOT NULL DEFAULT false,
  requires_note boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.edit_reasons ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read edit_reasons"
  ON public.edit_reasons FOR SELECT
  USING (true);

CREATE POLICY "Auth can manage edit_reasons"
  ON public.edit_reasons FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE UNIQUE INDEX IF NOT EXISTS edit_reasons_cat_label_uq
  ON public.edit_reasons (category, lower(label));

INSERT INTO public.edit_reasons (category, label, is_system, requires_note, sort_order) VALUES
  ('general', 'Client updated info',        true, false, 10),
  ('general', 'Verification correction',    true, false, 20),
  ('general', 'Operational update',         true, false, 30),
  ('general', 'Data correction',            true, false, 40),
  ('general', 'Duplicate cleanup',          true, false, 50),
  ('general', 'Manager escalation',         true, true,  60),
  ('general', 'Other',                      true, true,  99),
  ('maid',    'Verification correction',    true, false, 10),
  ('maid',    'Profile update from caller', true, false, 20),
  ('maid',    'Salary negotiation',         true, false, 30),
  ('client',  'Client updated info',        true, false, 10),
  ('client',  'Requirement change',         true, false, 20),
  ('contract','Renewal adjustment',         true, false, 10),
  ('contract','Replacement adjustment',     true, false, 20),
  ('payment', 'Payment correction',         true, true,  10)
ON CONFLICT DO NOTHING;
