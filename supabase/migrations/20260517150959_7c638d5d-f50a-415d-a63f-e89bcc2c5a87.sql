CREATE TABLE public.qa_issues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  module text NOT NULL,
  severity text NOT NULL DEFAULT 'medium',
  title text NOT NULL,
  repro_steps text,
  notes text,
  status text NOT NULL DEFAULT 'open',
  reporter text NOT NULL DEFAULT 'Admin',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.qa_issues ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Auth can view qa_issues" ON public.qa_issues FOR SELECT TO authenticated USING (true);
CREATE POLICY "Auth can insert qa_issues" ON public.qa_issues FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Auth can update qa_issues" ON public.qa_issues FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Admins can delete qa_issues" ON public.qa_issues FOR DELETE TO authenticated USING (is_admin(auth.uid()));

CREATE TRIGGER update_qa_issues_updated_at
BEFORE UPDATE ON public.qa_issues
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();