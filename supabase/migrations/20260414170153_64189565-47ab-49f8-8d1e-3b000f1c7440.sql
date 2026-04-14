
CREATE TABLE public.suggested_matches (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  requirement_id UUID NOT NULL,
  maid_id UUID NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'suggested',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(requirement_id, maid_id)
);

ALTER TABLE public.suggested_matches ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anon can manage suggested_matches" ON public.suggested_matches FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Auth can manage suggested_matches" ON public.suggested_matches FOR ALL TO authenticated USING (true) WITH CHECK (true);
