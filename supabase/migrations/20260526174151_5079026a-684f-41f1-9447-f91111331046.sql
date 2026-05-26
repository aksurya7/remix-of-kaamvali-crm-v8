
-- ============ DROP ANON POLICIES ON SENSITIVE TABLES ============
DROP POLICY IF EXISTS "Anon can view activity_logs" ON public.activity_logs;
DROP POLICY IF EXISTS "Anon can insert activity_logs" ON public.activity_logs;

DROP POLICY IF EXISTS "Anon can view change_logs" ON public.change_logs;
DROP POLICY IF EXISTS "Anon can insert change_logs" ON public.change_logs;

DROP POLICY IF EXISTS "Anon can view client_maid_assignments" ON public.client_maid_assignments;
DROP POLICY IF EXISTS "Anon can view client_replacements" ON public.client_replacements;

DROP POLICY IF EXISTS "Anon can view client_requirements" ON public.client_requirements;
DROP POLICY IF EXISTS "Anon can update client_requirements" ON public.client_requirements;

DROP POLICY IF EXISTS "Anon can view clients" ON public.clients;
DROP POLICY IF EXISTS "Anon can update clients" ON public.clients;

DROP POLICY IF EXISTS "Anon can view contracts" ON public.contracts;
DROP POLICY IF EXISTS "Anon can update contracts" ON public.contracts;

DROP POLICY IF EXISTS "Anon can view contract_payments" ON public.contract_payments;

DROP POLICY IF EXISTS "Anon can view maids" ON public.maids;
DROP POLICY IF EXISTS "Anon can update maids" ON public.maids;

DROP POLICY IF EXISTS "Anon read availability history" ON public.maid_availability_history;
DROP POLICY IF EXISTS "Anon insert availability history" ON public.maid_availability_history;

DROP POLICY IF EXISTS "Anon can write maid_contacts (dev)" ON public.maid_contacts;
DROP POLICY IF EXISTS "Anyone can read maid_contacts" ON public.maid_contacts;

DROP POLICY IF EXISTS "Anon can view manual_tasks" ON public.manual_tasks;
DROP POLICY IF EXISTS "Anon can view message_logs" ON public.message_logs;
DROP POLICY IF EXISTS "Anon can view export_jobs" ON public.export_jobs;
DROP POLICY IF EXISTS "Anon can view import_logs" ON public.import_logs;
DROP POLICY IF EXISTS "Anon can view company_settings" ON public.company_settings;
DROP POLICY IF EXISTS "Anon can view knowledge_base" ON public.knowledge_base;
DROP POLICY IF EXISTS "Anon can view maid_profile_shares" ON public.maid_profile_shares;

-- Revoke base anon table privileges so PostgREST blocks reads even if a stray policy is added later
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.activity_logs FROM anon;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.change_logs FROM anon;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.client_maid_assignments FROM anon;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.client_replacements FROM anon;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.client_requirements FROM anon;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.clients FROM anon;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.contracts FROM anon;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.contract_payments FROM anon;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.maids FROM anon;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.maid_availability_history FROM anon;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.maid_contacts FROM anon;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.manual_tasks FROM anon;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.message_logs FROM anon;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.export_jobs FROM anon;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.import_logs FROM anon;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.company_settings FROM anon;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.knowledge_base FROM anon;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.maid_profile_shares FROM anon;

-- ============ STORAGE BUCKET LOCKDOWN ============
DROP POLICY IF EXISTS "Anyone can view maid documents" ON storage.objects;

CREATE POLICY "Authenticated can view maid documents"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'maid-documents');

-- ============ SECURITY DEFINER FUNCTION HARDENING ============
-- Revoke public/anon EXECUTE on definer functions that are not meant to be called by visitors
REVOKE EXECUTE ON FUNCTION public.is_admin(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.sweep_expired_shares() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.enforce_blacklist_admin_only() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.enforce_task_assignment_rules() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.sync_contract_side_effects() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.validate_maid_availability() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.log_maid_availability_change() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.enforce_maid_contact_rules() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.protect_system_rows() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.generate_client_id() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.generate_maid_id() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.increment_maid_shared(uuid) FROM PUBLIC, anon;
-- increment_share_view stays callable by anon for public share page view counter
