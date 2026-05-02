import { useEffect, useState } from "react";
import { Loader2, Save, Shield } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  loadAllRolePermissions,
  ROLE_LABELS,
  ALL_ROLES,
  type RolePermission,
} from "@/hooks/usePermissions";
import { normalizeProfiles, type ExportFieldProfile } from "@/lib/exportFields";

export default function RolePermissionsManager() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [perms, setPerms] = useState<RolePermission[]>([]);
  const [profiles, setProfiles] = useState<ExportFieldProfile[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const [p, settings] = await Promise.all([
          loadAllRolePermissions(),
          supabase
            .from("company_settings")
            .select("export_field_profiles, export_field_config")
            .limit(1)
            .maybeSingle(),
        ]);
        setPerms(p);
        setProfiles(
          normalizeProfiles(settings.data?.export_field_profiles, settings.data?.export_field_config),
        );
      } catch (e: any) {
        toast({ title: "Failed to load", description: e.message, variant: "destructive" });
      } finally {
        setLoading(false);
      }
    })();
  }, [toast]);

  const toggle = (role: string, key: "can_import" | "can_export", val: boolean) =>
    setPerms((prev) => prev.map((p) => (p.role === role ? { ...p, [key]: val } : p)));

  const toggleProfile = (role: string, profileId: string, val: boolean) =>
    setPerms((prev) =>
      prev.map((p) => {
        if (p.role !== role) return p;
        const set = new Set(p.allowed_profile_ids);
        if (val) set.add(profileId);
        else set.delete(profileId);
        return { ...p, allowed_profile_ids: Array.from(set) };
      }),
    );

  const setAllProfiles = (role: string) =>
    setPerms((prev) => prev.map((p) => (p.role === role ? { ...p, allowed_profile_ids: [] } : p)));

  const save = async () => {
    setSaving(true);
    try {
      const rows = perms.map((p) => ({
        role: p.role,
        can_import: p.can_import,
        can_export: p.can_export,
        allowed_profile_ids: p.allowed_profile_ids,
      }));
      const { error } = await supabase.from("role_permissions").upsert(rows, { onConflict: "role" });
      if (error) throw error;
      toast({ title: "Saved", description: "Role permissions updated." });
    } catch (e: any) {
      toast({ title: "Save failed", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-10">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm">
          <Shield className="h-4 w-4 text-primary" /> Role Permissions
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Control which roles can import data, export data, and which export profiles each role can use.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full text-xs">
            <thead className="bg-muted/40 text-left">
              <tr>
                <th className="px-3 py-2 font-medium">Role</th>
                <th className="px-3 py-2 font-medium">Import</th>
                <th className="px-3 py-2 font-medium">Export</th>
                <th className="px-3 py-2 font-medium">Allowed Export Profiles</th>
              </tr>
            </thead>
            <tbody>
              {perms.map((p) => {
                const allAllowed = p.allowed_profile_ids.length === 0;
                return (
                  <tr key={p.role} className="border-t border-border align-top">
                    <td className="px-3 py-2 font-medium text-foreground">{ROLE_LABELS[p.role]}</td>
                    <td className="px-3 py-2">
                      <Switch
                        checked={p.can_import}
                        onCheckedChange={(v) => toggle(p.role, "can_import", v)}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <Switch
                        checked={p.can_export}
                        onCheckedChange={(v) => toggle(p.role, "can_export", v)}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-col gap-1.5">
                        <label className="flex items-center gap-2">
                          <Checkbox
                            checked={allAllowed}
                            onCheckedChange={(v) => {
                              if (v) setAllProfiles(p.role);
                              else
                                setPerms((prev) =>
                                  prev.map((x) =>
                                    x.role === p.role
                                      ? {
                                          ...x,
                                          allowed_profile_ids: profiles.map((pr) => pr.id),
                                        }
                                      : x,
                                  ),
                                );
                            }}
                          />
                          <span className="text-muted-foreground">All profiles</span>
                        </label>
                        {!allAllowed &&
                          profiles.map((pr) => (
                            <label key={pr.id} className="flex items-center gap-2">
                              <Checkbox
                                checked={p.allowed_profile_ids.includes(pr.id)}
                                onCheckedChange={(v) => toggleProfile(p.role, pr.id, !!v)}
                                disabled={!p.can_export}
                              />
                              <span className="text-foreground">{pr.name}</span>
                            </label>
                          ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end">
          <Button size="sm" onClick={save} disabled={saving}>
            {saving ? (
              <><Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> Saving…</>
            ) : (
              <><Save className="mr-1 h-3.5 w-3.5" /> Save</>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
