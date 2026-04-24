import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export type AppRole = "admin" | "manager_head" | "manager" | "caller";

/**
 * Resolves the current user's role from the `profiles` table.
 * In DEV_BYPASS mode (no session) defaults to "admin" so documents/admin
 * features remain visible while building.
 */
export function useUserRole() {
  const { user } = useAuth();
  const [role, setRole] = useState<AppRole>("admin");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const fetchRole = async () => {
      if (!user?.id) {
        if (active) {
          setRole("admin"); // dev-bypass fallback
          setLoading(false);
        }
        return;
      }
      const { data } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();
      if (!active) return;
      setRole((data?.role as AppRole) || "caller");
      setLoading(false);
    };
    fetchRole();
    return () => {
      active = false;
    };
  }, [user?.id]);

  const isAdmin = role === "admin";
  const isManager = role === "manager_head" || role === "manager";
  const canManageDocs = isAdmin; // upload / replace / delete
  const canDownloadDocs = isAdmin || isManager;
  const canViewDocs = true; // everyone authenticated
  return { role, loading, isAdmin, isManager, canManageDocs, canDownloadDocs, canViewDocs };
}
