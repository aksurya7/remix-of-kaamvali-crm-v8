import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useUserRole, type AppRole } from "@/hooks/useUserRole";

export interface RolePermission {
  role: AppRole;
  can_import: boolean;
  can_export: boolean;
  /** empty array = all profiles allowed */
  allowed_profile_ids: string[];
}

const DEFAULTS: Record<AppRole, RolePermission> = {
  admin: { role: "admin", can_import: true, can_export: true, allowed_profile_ids: [] },
  manager_head: { role: "manager_head", can_import: false, can_export: true, allowed_profile_ids: [] },
  manager: { role: "manager", can_import: false, can_export: true, allowed_profile_ids: [] },
  caller: { role: "caller", can_import: false, can_export: false, allowed_profile_ids: [] },
};

/** Loads the per-role permission row for the current user. */
export function usePermissions() {
  const { role, loading: roleLoading } = useUserRole();
  const [perm, setPerm] = useState<RolePermission>(DEFAULTS.admin);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (roleLoading) return;
    let active = true;
    (async () => {
      const { data } = await supabase
        .from("role_permissions")
        .select("role, can_import, can_export, allowed_profile_ids")
        .eq("role", role)
        .maybeSingle();
      if (!active) return;
      if (data) {
        setPerm({
          role: data.role as AppRole,
          can_import: !!data.can_import,
          can_export: !!data.can_export,
          allowed_profile_ids: Array.isArray(data.allowed_profile_ids)
            ? (data.allowed_profile_ids as string[])
            : [],
        });
      } else {
        setPerm(DEFAULTS[role] ?? DEFAULTS.caller);
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [role, roleLoading]);

  const canUseProfile = (profileId: string) =>
    perm.allowed_profile_ids.length === 0 || perm.allowed_profile_ids.includes(profileId);

  return { ...perm, loading, canUseProfile };
}

/** Admin-only: load every role's permissions for the management screen. */
export async function loadAllRolePermissions(): Promise<RolePermission[]> {
  const { data, error } = await supabase
    .from("role_permissions")
    .select("role, can_import, can_export, allowed_profile_ids");
  if (error) throw error;
  const map = new Map<AppRole, RolePermission>();
  (data || []).forEach((d: any) =>
    map.set(d.role as AppRole, {
      role: d.role as AppRole,
      can_import: !!d.can_import,
      can_export: !!d.can_export,
      allowed_profile_ids: Array.isArray(d.allowed_profile_ids) ? d.allowed_profile_ids : [],
    }),
  );
  return (Object.keys(DEFAULTS) as AppRole[]).map((r) => map.get(r) || DEFAULTS[r]);
}

export const ROLE_LABELS: Record<AppRole, string> = {
  admin: "Admin",
  manager_head: "Manager Head",
  manager: "Manager",
  caller: "Caller",
};

export const ALL_ROLES: AppRole[] = ["admin", "manager_head", "manager", "caller"];
