
-- Dynamic skills table
CREATE TABLE public.custom_skills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  service_type TEXT NOT NULL,
  parent_id UUID REFERENCES public.custom_skills(id) ON DELETE CASCADE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Suggestions table for "Other" values
CREATE TABLE public.field_suggestions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  field_name TEXT NOT NULL,
  value TEXT NOT NULL,
  created_by TEXT NOT NULL DEFAULT 'System',
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- RLS for custom_skills
ALTER TABLE public.custom_skills ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view active skills" ON public.custom_skills FOR SELECT USING (true);
CREATE POLICY "Anon can manage skills" ON public.custom_skills FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Auth can manage skills" ON public.custom_skills FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- RLS for field_suggestions
ALTER TABLE public.field_suggestions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view suggestions" ON public.field_suggestions FOR SELECT USING (true);
CREATE POLICY "Anon can manage suggestions" ON public.field_suggestions FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Auth can manage suggestions" ON public.field_suggestions FOR ALL TO authenticated USING (true) WITH CHECK (true);
