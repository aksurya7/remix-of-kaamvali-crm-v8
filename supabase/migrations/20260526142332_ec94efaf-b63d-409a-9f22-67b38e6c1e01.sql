-- Phase B: enable dev-mode inline editing for contracts & requirements
DROP POLICY IF EXISTS "Anon can update contracts" ON public.contracts;
CREATE POLICY "Anon can update contracts" ON public.contracts FOR UPDATE TO anon USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Anon can update client_requirements" ON public.client_requirements;
CREATE POLICY "Anon can update client_requirements" ON public.client_requirements FOR UPDATE TO anon USING (true) WITH CHECK (true);

-- Seed contract & requirement edit reasons
INSERT INTO public.edit_reasons (category, label, sort_order, is_system)
VALUES
  ('contract', 'Client request', 10, true),
  ('contract', 'Fee adjustment', 20, true),
  ('contract', 'Date correction', 30, true),
  ('contract', 'Payment update', 40, true),
  ('contract', 'Replacement update', 50, true),
  ('contract', 'Cancellation', 60, true),
  ('requirement', 'Client updated needs', 10, true),
  ('requirement', 'Budget revision', 20, true),
  ('requirement', 'Stage change', 30, true),
  ('requirement', 'Operational correction', 40, true)
ON CONFLICT DO NOTHING;