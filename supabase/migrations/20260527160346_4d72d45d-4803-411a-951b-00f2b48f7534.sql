DROP POLICY IF EXISTS "Anon can view profile_shares" ON public.profile_shares;
REVOKE SELECT ON public.profile_shares FROM anon;