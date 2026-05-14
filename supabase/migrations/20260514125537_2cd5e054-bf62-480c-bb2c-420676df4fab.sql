
-- =========================================================
-- Drop ALL anonymous policies on public schema tables
-- =========================================================
DROP POLICY IF EXISTS "Anon can insert logs" ON public.activity_logs;
DROP POLICY IF EXISTS "Anon can view logs" ON public.activity_logs;
DROP POLICY IF EXISTS "Anon can manage areas" ON public.areas;
DROP POLICY IF EXISTS "Anon can insert change_logs" ON public.change_logs;
DROP POLICY IF EXISTS "Anon can view change_logs" ON public.change_logs;
DROP POLICY IF EXISTS "Anon can manage cities" ON public.cities;
DROP POLICY IF EXISTS "Anon can manage assignments" ON public.client_maid_assignments;
DROP POLICY IF EXISTS "Anon can manage client_replacements" ON public.client_replacements;
DROP POLICY IF EXISTS "Anon can manage client_requirements" ON public.client_requirements;
DROP POLICY IF EXISTS "Anon can delete clients" ON public.clients;
DROP POLICY IF EXISTS "Anon can insert clients" ON public.clients;
DROP POLICY IF EXISTS "Anon can update clients" ON public.clients;
DROP POLICY IF EXISTS "Anon can view clients" ON public.clients;
DROP POLICY IF EXISTS "Anon can manage communities" ON public.communities;
DROP POLICY IF EXISTS "Anon can insert settings" ON public.company_settings;
DROP POLICY IF EXISTS "Anon can update settings" ON public.company_settings;
DROP POLICY IF EXISTS "Anon can view settings" ON public.company_settings;
DROP POLICY IF EXISTS "Anon can manage contract_payments" ON public.contract_payments;
DROP POLICY IF EXISTS "Anon can manage contracts" ON public.contracts;
DROP POLICY IF EXISTS "Anon can manage countries" ON public.countries;
DROP POLICY IF EXISTS "Anon can manage cuisines" ON public.cuisines;
DROP POLICY IF EXISTS "Anon can manage skills" ON public.custom_skills;
DROP POLICY IF EXISTS "Anon can manage dishes" ON public.dishes;
DROP POLICY IF EXISTS "Anon manage export_jobs" ON public.export_jobs;
DROP POLICY IF EXISTS "Anon can manage suggestions" ON public.field_suggestions;
DROP POLICY IF EXISTS "Anon can manage genders" ON public.genders;
DROP POLICY IF EXISTS "Anon can manage hold_reasons" ON public.hold_reasons;
DROP POLICY IF EXISTS "Anon can manage import_logs" ON public.import_logs;
DROP POLICY IF EXISTS "Anon can delete kb" ON public.knowledge_base;
DROP POLICY IF EXISTS "Anon can insert kb" ON public.knowledge_base;
DROP POLICY IF EXISTS "Anon can update kb" ON public.knowledge_base;
DROP POLICY IF EXISTS "Anon can view kb" ON public.knowledge_base;
DROP POLICY IF EXISTS "Anon can manage lead_sources" ON public.lead_sources;
DROP POLICY IF EXISTS "Anon can manage lost_reasons" ON public.lost_reasons;
DROP POLICY IF EXISTS "Anon can delete maids" ON public.maids;
DROP POLICY IF EXISTS "Anon can insert maids" ON public.maids;
DROP POLICY IF EXISTS "Anon can update maids" ON public.maids;
DROP POLICY IF EXISTS "Anon can view maids" ON public.maids;
DROP POLICY IF EXISTS "Anon can manage manual_tasks" ON public.manual_tasks;
DROP POLICY IF EXISTS "Anon can manage message_logs" ON public.message_logs;
DROP POLICY IF EXISTS "Anon can manage pipeline_stages" ON public.pipeline_stages;
DROP POLICY IF EXISTS "Anon can manage profile_fields" ON public.profile_fields;
DROP POLICY IF EXISTS "Anon can manage profile_sections" ON public.profile_sections;
DROP POLICY IF EXISTS "Anon can manage profile_shares" ON public.profile_shares;
DROP POLICY IF EXISTS "Anon can read profiles" ON public.profiles;
DROP POLICY IF EXISTS "Anon can manage religions" ON public.religions;
DROP POLICY IF EXISTS "Anon can insert reminder_logs" ON public.reminder_logs;
DROP POLICY IF EXISTS "Anon can view reminder_logs" ON public.reminder_logs;
DROP POLICY IF EXISTS "Anon can manage replacement_requests" ON public.replacement_requests;
DROP POLICY IF EXISTS "Anon can manage revenue_entries" ON public.revenue_entries;
DROP POLICY IF EXISTS "Anon can read role_permissions" ON public.role_permissions;
DROP POLICY IF EXISTS "Anon manage role_permissions (dev bypass)" ON public.role_permissions;
DROP POLICY IF EXISTS "Anon can manage salary_presets" ON public.salary_presets;
DROP POLICY IF EXISTS "Anon can manage service_categories" ON public.service_categories;
DROP POLICY IF EXISTS "Anon can manage states" ON public.states;
DROP POLICY IF EXISTS "Anon can manage suggested_matches" ON public.suggested_matches;
DROP POLICY IF EXISTS "Anon can manage templates" ON public.whatsapp_templates;
DROP POLICY IF EXISTS "Anon can manage work_types" ON public.work_types;

-- Allow authenticated users to read role_permissions (needed by usePermissions hook)
DROP POLICY IF EXISTS "Auth can read role_permissions" ON public.role_permissions;
CREATE POLICY "Auth can read role_permissions" ON public.role_permissions
  FOR SELECT TO authenticated USING (true);

-- =========================================================
-- Storage: make sensitive buckets private + drop anon storage policies
-- =========================================================
UPDATE storage.buckets SET public = false WHERE id IN ('maid-documents', 'exports');

DROP POLICY IF EXISTS "Allow public reads" ON storage.objects;
DROP POLICY IF EXISTS "Allow public updates" ON storage.objects;
DROP POLICY IF EXISTS "Allow public uploads" ON storage.objects;
DROP POLICY IF EXISTS "Anon upload exports (dev)" ON storage.objects;
DROP POLICY IF EXISTS "Public read exports bucket" ON storage.objects;

-- Authenticated staff can read/write the two private buckets
CREATE POLICY "Auth read maid-documents" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'maid-documents');
CREATE POLICY "Auth write maid-documents" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'maid-documents');
CREATE POLICY "Auth update maid-documents" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'maid-documents');
CREATE POLICY "Auth delete maid-documents" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'maid-documents');

CREATE POLICY "Auth read exports" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'exports');
CREATE POLICY "Auth write exports" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'exports');
CREATE POLICY "Auth update exports" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'exports');
CREATE POLICY "Auth delete exports" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'exports');
