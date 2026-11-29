CREATE OR REPLACE FUNCTION public.is_active_staff(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = _user_id AND status IN ('approved','active'))
$$;
CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = _user_id AND role = 'admin' AND status IN ('approved','active'))
$$;
CREATE OR REPLACE FUNCTION public.is_manager_or_admin(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = _user_id AND role IN ('admin','manager_head','manager') AND status IN ('approved','active'))
$$;
REVOKE EXECUTE ON FUNCTION public.is_active_staff(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.is_manager_or_admin(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_active_staff(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_manager_or_admin(uuid) TO authenticated, service_role;

-- Prevent self-escalation of role/status
CREATE OR REPLACE FUNCTION public.protect_profile_privileges()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND (NEW.role IS DISTINCT FROM OLD.role OR NEW.status IS DISTINCT FROM OLD.status)
     AND NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Only admins can change role or status';
  END IF;
  IF auth.uid() IS NOT NULL AND NEW.id = auth.uid() AND NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'You cannot change your own status';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_protect_profile_privileges ON public.profiles;
CREATE TRIGGER trg_protect_profile_privileges BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.protect_profile_privileges();

-- Replace every always-true staff policy with an active-staff check
DO $$
DECLARE r record; q text; c text; cmdtxt text;
BEGIN
  FOR r IN SELECT tablename, policyname, cmd, qual, with_check FROM pg_policies
           WHERE schemaname='public' AND 'authenticated' = ANY(roles)
             AND (qual='true' OR with_check='true')
             AND tablename NOT IN ('revenue_entries','qa_issues','export_jobs','maid_profile_shares')
  LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', r.policyname, r.tablename);
    cmdtxt := r.cmd;
    IF r.cmd IN ('SELECT','DELETE') THEN
      EXECUTE format('CREATE POLICY %I ON public.%I FOR %s TO authenticated USING ((select public.is_active_staff((select auth.uid()))))', r.policyname, r.tablename, cmdtxt);
    ELSIF r.cmd = 'INSERT' THEN
      EXECUTE format('CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK ((select public.is_active_staff((select auth.uid()))))', r.policyname, r.tablename);
    ELSE
      EXECUTE format('CREATE POLICY %I ON public.%I FOR %s TO authenticated USING ((select public.is_active_staff((select auth.uid())))) WITH CHECK ((select public.is_active_staff((select auth.uid()))))', r.policyname, r.tablename, cmdtxt);
    END IF;
  END LOOP;
END $$;

-- Revenue: admins only
DROP POLICY IF EXISTS "Auth can manage revenue_entries" ON public.revenue_entries;
CREATE POLICY "Admins manage revenue_entries" ON public.revenue_entries FOR ALL TO authenticated
  USING ((select public.is_admin((select auth.uid())))) WITH CHECK ((select public.is_admin((select auth.uid()))));

-- QA: admins only
DROP POLICY IF EXISTS "Auth can insert qa_issues" ON public.qa_issues;
DROP POLICY IF EXISTS "Auth can update qa_issues" ON public.qa_issues;
DROP POLICY IF EXISTS "Auth can view qa_issues" ON public.qa_issues;
DROP POLICY IF EXISTS "Admins can delete qa_issues" ON public.qa_issues;
CREATE POLICY "Admins manage qa_issues" ON public.qa_issues FOR ALL TO authenticated
  USING ((select public.is_admin((select auth.uid())))) WITH CHECK ((select public.is_admin((select auth.uid()))));

-- Export jobs: owner bound
ALTER TABLE public.export_jobs ALTER COLUMN created_by_id SET DEFAULT auth.uid();
DROP POLICY IF EXISTS "Auth insert export_jobs" ON public.export_jobs;
DROP POLICY IF EXISTS "Auth read export_jobs" ON public.export_jobs;
DROP POLICY IF EXISTS "Auth update export_jobs" ON public.export_jobs;
CREATE POLICY "Staff insert own export_jobs" ON public.export_jobs FOR INSERT TO authenticated
  WITH CHECK (created_by_id = (select auth.uid()) AND (select public.is_active_staff((select auth.uid()))));
CREATE POLICY "Owners or admins read export_jobs" ON public.export_jobs FOR SELECT TO authenticated
  USING (created_by_id = (select auth.uid()) OR (select public.is_admin((select auth.uid()))));
CREATE POLICY "Owners update export_jobs" ON public.export_jobs FOR UPDATE TO authenticated
  USING (created_by_id = (select auth.uid())) WITH CHECK (created_by_id = (select auth.uid()));

-- Maid profile shares: active staff, creator bound
DROP POLICY IF EXISTS "Auth can manage maid_profile_shares" ON public.maid_profile_shares;
CREATE POLICY "Staff read maid_profile_shares" ON public.maid_profile_shares FOR SELECT TO authenticated
  USING ((select public.is_active_staff((select auth.uid()))));
CREATE POLICY "Staff create own maid_profile_shares" ON public.maid_profile_shares FOR INSERT TO authenticated
  WITH CHECK ((select public.is_active_staff((select auth.uid()))) AND shared_by_user_id = (select auth.uid()));
CREATE POLICY "Owner or admin update maid_profile_shares" ON public.maid_profile_shares FOR UPDATE TO authenticated
  USING (shared_by_user_id = (select auth.uid()) OR (select public.is_admin((select auth.uid()))))
  WITH CHECK (shared_by_user_id = (select auth.uid()) OR (select public.is_admin((select auth.uid()))));
CREATE POLICY "Owner or admin delete maid_profile_shares" ON public.maid_profile_shares FOR DELETE TO authenticated
  USING (shared_by_user_id = (select auth.uid()) OR (select public.is_admin((select auth.uid()))));

-- Share view counter: server only
REVOKE EXECUTE ON FUNCTION public.increment_share_view(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_share_view(uuid) TO service_role;

-- Storage: exports (written by server only; owners read their job folder)
DROP POLICY IF EXISTS "Auth read exports" ON storage.objects;
DROP POLICY IF EXISTS "Auth write exports" ON storage.objects;
DROP POLICY IF EXISTS "Auth upload exports" ON storage.objects;
DROP POLICY IF EXISTS "Auth update exports" ON storage.objects;
DROP POLICY IF EXISTS "Auth delete exports" ON storage.objects;
CREATE POLICY "Owners read own exports" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'exports' AND (
    (select public.is_admin((select auth.uid())))
    OR EXISTS (SELECT 1 FROM public.export_jobs j WHERE j.id::text = (storage.foldername(name))[1] AND j.created_by_id = (select auth.uid()))
  ));

-- Storage: maid documents
DROP POLICY IF EXISTS "Auth read maid-documents" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated can view maid documents" ON storage.objects;
DROP POLICY IF EXISTS "Auth write maid-documents" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload maid documents" ON storage.objects;
DROP POLICY IF EXISTS "Auth update maid-documents" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update maid documents" ON storage.objects;
DROP POLICY IF EXISTS "Auth delete maid-documents" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete maid documents" ON storage.objects;
CREATE POLICY "Managers read maid documents" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'maid-documents' AND ((select public.is_manager_or_admin((select auth.uid())))
    OR name LIKE 'avatars/' || (select auth.uid())::text || '.%'));
CREATE POLICY "Staff upload maid documents" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'maid-documents' AND (select public.is_active_staff((select auth.uid()))));
CREATE POLICY "Managers or owner update maid documents" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'maid-documents' AND ((select public.is_manager_or_admin((select auth.uid())))
    OR (name LIKE 'avatars/' || (select auth.uid())::text || '.%' AND (select public.is_active_staff((select auth.uid()))))));
CREATE POLICY "Managers delete maid documents" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'maid-documents' AND (select public.is_manager_or_admin((select auth.uid()))));