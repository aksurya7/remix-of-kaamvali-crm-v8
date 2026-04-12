
-- Lost reasons table
CREATE TABLE public.lost_reasons (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
ALTER TABLE public.lost_reasons ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anon can manage lost_reasons" ON public.lost_reasons FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Auth can manage lost_reasons" ON public.lost_reasons FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Hold reasons table
CREATE TABLE public.hold_reasons (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
ALTER TABLE public.hold_reasons ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anon can manage hold_reasons" ON public.hold_reasons FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Auth can manage hold_reasons" ON public.hold_reasons FOR ALL TO authenticated USING (true) WITH CHECK (true);
