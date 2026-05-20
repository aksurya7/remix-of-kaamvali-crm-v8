// PHASE SHARE.1 — PDF share permission hook
// Reads company_settings.pdf_share_roles and compares against current role.
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useUserRole } from "@/hooks/useUserRole";

export function usePdfSharePermission() {
  const { role, loading: roleLoading } = useUserRole();
  const [allowed, setAllowed] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (roleLoading) return;
    let active = true;
    (async () => {
      const { data } = await supabase
        .from("company_settings")
        .select("pdf_share_roles")
        .limit(1)
        .maybeSingle();
      if (!active) return;
      const roles: string[] = Array.isArray((data as any)?.pdf_share_roles)
        ? ((data as any).pdf_share_roles as string[])
        : ["admin", "manager_head"];
      setAllowed(roles.includes(role));
      setLoading(false);
    })();
    return () => { active = false; };
  }, [role, roleLoading]);

  return { allowed, loading };
}
