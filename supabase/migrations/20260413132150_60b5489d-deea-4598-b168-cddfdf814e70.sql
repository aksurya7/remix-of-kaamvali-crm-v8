
CREATE TABLE public.contract_payments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  contract_id UUID NOT NULL REFERENCES public.contracts(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL DEFAULT 0,
  payment_mode TEXT NOT NULL DEFAULT 'cash',
  transaction_id TEXT,
  screenshot_url TEXT,
  note TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.contract_payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anon can manage contract_payments" ON public.contract_payments FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Auth can manage contract_payments" ON public.contract_payments FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE INDEX idx_contract_payments_contract_id ON public.contract_payments (contract_id);
