
CREATE TABLE public.replacement_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL,
  requirement_id UUID,
  contract_id UUID,
  current_maid_id UUID,
  new_maid_id UUID,
  reason TEXT NOT NULL DEFAULT 'other',
  priority TEXT NOT NULL DEFAULT 'normal',
  status TEXT NOT NULL DEFAULT 'open',
  notes TEXT,
  timeline JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.replacement_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anon can manage replacement_requests"
  ON public.replacement_requests FOR ALL TO anon
  USING (true) WITH CHECK (true);

CREATE POLICY "Auth can manage replacement_requests"
  ON public.replacement_requests FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

CREATE TRIGGER update_replacement_requests_updated_at
  BEFORE UPDATE ON public.replacement_requests
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
