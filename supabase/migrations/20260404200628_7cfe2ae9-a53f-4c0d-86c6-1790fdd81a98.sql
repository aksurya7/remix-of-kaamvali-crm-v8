
-- Allow anon users full access to maids table
CREATE POLICY "Anon can view maids" ON public.maids FOR SELECT TO anon USING (true);
CREATE POLICY "Anon can insert maids" ON public.maids FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Anon can update maids" ON public.maids FOR UPDATE TO anon USING (true);
CREATE POLICY "Anon can delete maids" ON public.maids FOR DELETE TO anon USING (true);

-- Allow anon users full access to clients table
CREATE POLICY "Anon can view clients" ON public.clients FOR SELECT TO anon USING (true);
CREATE POLICY "Anon can insert clients" ON public.clients FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Anon can update clients" ON public.clients FOR UPDATE TO anon USING (true);
CREATE POLICY "Anon can delete clients" ON public.clients FOR DELETE TO anon USING (true);

-- Allow anon users access to company_settings
CREATE POLICY "Anon can view settings" ON public.company_settings FOR SELECT TO anon USING (true);
CREATE POLICY "Anon can insert settings" ON public.company_settings FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Anon can update settings" ON public.company_settings FOR UPDATE TO anon USING (true);

-- Allow anon users access to knowledge_base
CREATE POLICY "Anon can view kb" ON public.knowledge_base FOR SELECT TO anon USING (true);
CREATE POLICY "Anon can insert kb" ON public.knowledge_base FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Anon can update kb" ON public.knowledge_base FOR UPDATE TO anon USING (true);
CREATE POLICY "Anon can delete kb" ON public.knowledge_base FOR DELETE TO anon USING (true);
