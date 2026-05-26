
-- DEV: allow anon to edit and log changes (mirrors existing anon SELECT policies)
CREATE POLICY "Anon can update clients" ON public.clients FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Anon can update maids" ON public.maids FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Anon can insert change_logs" ON public.change_logs FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Anon can insert activity_logs" ON public.activity_logs FOR INSERT TO anon WITH CHECK (true);
