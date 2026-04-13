
CREATE TABLE public.contracts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  client_id UUID NOT NULL,
  maid_id UUID NOT NULL,
  requirement_id UUID,
  share_id UUID,
  contract_duration_months INTEGER DEFAULT 12,
  custom_duration TEXT,
  start_date DATE DEFAULT CURRENT_DATE,
  end_date DATE,
  trial_days INTEGER DEFAULT 2,
  trial_completed BOOLEAN DEFAULT false,
  fee_type TEXT DEFAULT 'salary_based',
  total_fee INTEGER DEFAULT 0,
  fee_received BOOLEAN DEFAULT false,
  advance_taken BOOLEAN DEFAULT false,
  advance_amount INTEGER DEFAULT 0,
  advance_reason TEXT,
  replacements_allowed INTEGER DEFAULT 3,
  replacements_used INTEGER DEFAULT 0,
  custom_terms TEXT,
  status TEXT DEFAULT 'active',
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.contracts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anon can manage contracts" ON public.contracts FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Auth can manage contracts" ON public.contracts FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TRIGGER update_contracts_updated_at BEFORE UPDATE ON public.contracts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
