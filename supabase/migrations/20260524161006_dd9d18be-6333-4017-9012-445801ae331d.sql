
-- Allow anon read access for dev bypass mode
CREATE POLICY "Anon can view clients" ON public.clients FOR SELECT TO anon USING (true);
CREATE POLICY "Anon can view maids" ON public.maids FOR SELECT TO anon USING (true);
CREATE POLICY "Anon can view client_requirements" ON public.client_requirements FOR SELECT TO anon USING (true);
CREATE POLICY "Anon can view contracts" ON public.contracts FOR SELECT TO anon USING (true);
CREATE POLICY "Anon can view client_maid_assignments" ON public.client_maid_assignments FOR SELECT TO anon USING (true);
CREATE POLICY "Anon can view profile_shares" ON public.profile_shares FOR SELECT TO anon USING (true);
CREATE POLICY "Anon can view maid_profile_shares" ON public.maid_profile_shares FOR SELECT TO anon USING (true);
CREATE POLICY "Anon can view contract_payments" ON public.contract_payments FOR SELECT TO anon USING (true);
CREATE POLICY "Anon can view client_replacements" ON public.client_replacements FOR SELECT TO anon USING (true);
CREATE POLICY "Anon can view manual_tasks" ON public.manual_tasks FOR SELECT TO anon USING (true);
CREATE POLICY "Anon can view activity_logs" ON public.activity_logs FOR SELECT TO anon USING (true);
CREATE POLICY "Anon can view change_logs" ON public.change_logs FOR SELECT TO anon USING (true);
CREATE POLICY "Anon can view company_settings" ON public.company_settings FOR SELECT TO anon USING (true);
CREATE POLICY "Anon can view knowledge_base" ON public.knowledge_base FOR SELECT TO anon USING (true);
CREATE POLICY "Anon can view import_logs" ON public.import_logs FOR SELECT TO anon USING (true);
CREATE POLICY "Anon can view export_jobs" ON public.export_jobs FOR SELECT TO anon USING (true);
CREATE POLICY "Anon can view message_logs" ON public.message_logs FOR SELECT TO anon USING (true);
