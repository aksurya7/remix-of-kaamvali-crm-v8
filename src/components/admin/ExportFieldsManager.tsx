import { useEffect, useMemo, useState } from "react";
import { Loader2, Save, RotateCcw, Plus, Trash2, Pencil, Check, X } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  EXPORT_FIELDS,
  type ExportEntityKey,
  type ExportFieldProfile,
  defaultExportFieldConfig,
  isFieldEnabled,
  newProfileId,
  normalizeProfiles,
  seedProfiles,
  DEFAULT_PROFILE_NAME,
} from "@/lib/exportFields";
import { useDeleteConfirm } from "@/hooks/useDeleteConfirm";

const ENTITY_LABELS: Record<ExportEntityKey, string> = {
  maids: "Maids",
  clients: "Clients",
  requirements: "Requirements",
};

export default function ExportFieldsManager() {
  const { toast } = useToast();
  const { confirmDelete, dialog: deleteDialog } = useDeleteConfirm();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settingsId, setSettingsId] = useState<string | null>(null);
  const [profiles, setProfiles] = useState<ExportFieldProfile[]>(seedProfiles());
  const [activeProfileId, setActiveProfileId] = useState<string>("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from("company_settings")
        .select("id, export_field_profiles, export_field_config")
        .limit(1)
        .maybeSingle();
      if (error) {
        toast({ title: "Failed to load settings", description: error.message, variant: "destructive" });
      } else {
        const list = normalizeProfiles(data?.export_field_profiles, data?.export_field_config);
        setProfiles(list);
        setActiveProfileId(list[0]?.id ?? "");
        if (data?.id) setSettingsId(data.id);
      }
      setLoading(false);
    })();
  }, [toast]);

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) ?? profiles[0],
    [profiles, activeProfileId],
  );

  const updateActiveConfig = (mutator: (cfg: ExportFieldProfile["config"]) => ExportFieldProfile["config"]) => {
    if (!activeProfile) return;
    setProfiles((prev) =>
      prev.map((p) => (p.id === activeProfile.id ? { ...p, config: mutator(p.config) } : p)),
    );
  };

  const toggleField = (entity: ExportEntityKey, field: string, value: boolean) => {
    updateActiveConfig((cfg) => ({
      ...cfg,
      [entity]: { ...(cfg[entity] || {}), [field]: value },
    }));
  };

  const setAll = (entity: ExportEntityKey, value: boolean) => {
    updateActiveConfig((cfg) => ({
      ...cfg,
      [entity]: Object.fromEntries(EXPORT_FIELDS[entity].map((f) => [f, value])),
    }));
  };

  const resetActiveDefaults = () => {
    updateActiveConfig(() => defaultExportFieldConfig());
  };

  const addProfile = () => {
    const baseName = "New Profile";
    let name = baseName;
    let n = 2;
    const taken = new Set(profiles.map((p) => p.name.toLowerCase()));
    while (taken.has(name.toLowerCase())) {
      name = `${baseName} ${n++}`;
    }
    const fresh: ExportFieldProfile = {
      id: newProfileId(),
      name,
      config: defaultExportFieldConfig(),
    };
    setProfiles((prev) => [...prev, fresh]);
    setActiveProfileId(fresh.id);
    setRenamingId(fresh.id);
    setRenameDraft(fresh.name);
  };

  const deleteProfile = async (id: string) => {
    if (profiles.length <= 1) {
      toast({ title: "Cannot delete", description: "Keep at least one profile.", variant: "destructive" });
      return;
    }
    const target = profiles.find((p) => p.id === id);
    if (!(await confirmDelete({ entityName: target?.name || "Profile", entityType: "export profile", isPermanent: true }))) return;
    const next = profiles.filter((p) => p.id !== id);
    setProfiles(next);
    if (activeProfileId === id) setActiveProfileId(next[0].id);
  };

  const startRename = (p: ExportFieldProfile) => {
    setRenamingId(p.id);
    setRenameDraft(p.name);
  };

  const commitRename = () => {
    const trimmed = renameDraft.trim();
    if (!trimmed) {
      setRenamingId(null);
      return;
    }
    if (
      profiles.some(
        (p) => p.id !== renamingId && p.name.toLowerCase() === trimmed.toLowerCase(),
      )
    ) {
      toast({ title: "Name already used", variant: "destructive" });
      return;
    }
    setProfiles((prev) => prev.map((p) => (p.id === renamingId ? { ...p, name: trimmed } : p)));
    setRenamingId(null);
  };

  const save = async () => {
    setSaving(true);
    try {
      const payload = { export_field_profiles: profiles as any };
      let id = settingsId;
      if (!id) {
        const { data, error } = await supabase
          .from("company_settings")
          .insert(payload)
          .select("id")
          .single();
        if (error) throw error;
        id = data.id;
        setSettingsId(id);
      } else {
        const { error } = await supabase
          .from("company_settings")
          .update(payload)
          .eq("id", id);
        if (error) throw error;
      }
      toast({ title: "Saved", description: "Export profiles updated." });
    } catch (e: any) {
      toast({ title: "Save failed", description: e?.message || "Unknown error", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const counts = useMemo(() => {
    const out: Record<ExportEntityKey, { on: number; total: number }> = {} as any;
    for (const ent of Object.keys(EXPORT_FIELDS) as ExportEntityKey[]) {
      const total = EXPORT_FIELDS[ent].length;
      const on = EXPORT_FIELDS[ent].filter((f) => isFieldEnabled(activeProfile?.config, ent, f)).length;
      out[ent] = { on, total };
    }
    return out;
  }, [activeProfile]);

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
        <CardTitle className="text-sm">Export Profiles</CardTitle>
        <p className="text-xs text-muted-foreground">
          Create multiple export field sets (e.g. <span className="text-foreground">{DEFAULT_PROFILE_NAME}</span>,
          “Client Sharing”). Pick one when downloading.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Profile selector + actions */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">Profile:</span>
          <Select value={activeProfileId} onValueChange={setActiveProfileId}>
            <SelectTrigger className="h-8 w-[220px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {profiles.map((p) => (
                <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {activeProfile && renamingId === activeProfile.id ? (
            <div className="flex items-center gap-1">
              <Input
                value={renameDraft}
                onChange={(e) => setRenameDraft(e.target.value)}
                className="h-8 w-[180px] text-xs"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter") commitRename();
                  if (e.key === "Escape") setRenamingId(null);
                }}
              />
              <Button size="sm" variant="ghost" onClick={commitRename}>
                <Check className="h-3.5 w-3.5" />
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setRenamingId(null)}>
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          ) : (
            activeProfile && (
              <Button size="sm" variant="outline" onClick={() => startRename(activeProfile)}>
                <Pencil className="mr-1 h-3.5 w-3.5" /> Rename
              </Button>
            )
          )}

          <Button size="sm" variant="outline" onClick={addProfile}>
            <Plus className="mr-1 h-3.5 w-3.5" /> New profile
          </Button>
          {activeProfile && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => deleteProfile(activeProfile.id)}
              disabled={profiles.length <= 1}
            >
              <Trash2 className="mr-1 h-3.5 w-3.5" /> Delete
            </Button>
          )}
        </div>

        {/* Field tabs for active profile */}
        {activeProfile && (
          <Tabs defaultValue="maids">
            <TabsList>
              {(Object.keys(EXPORT_FIELDS) as ExportEntityKey[]).map((ent) => (
                <TabsTrigger key={ent} value={ent} className="text-xs">
                  {ENTITY_LABELS[ent]}{" "}
                  <span className="ml-1 text-muted-foreground">
                    ({counts[ent].on}/{counts[ent].total})
                  </span>
                </TabsTrigger>
              ))}
            </TabsList>

            {(Object.keys(EXPORT_FIELDS) as ExportEntityKey[]).map((ent) => (
              <TabsContent key={ent} value={ent} className="space-y-3">
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => setAll(ent, true)}>
                    Enable all
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setAll(ent, false)}>
                    Disable all
                  </Button>
                </div>
                <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
                  {EXPORT_FIELDS[ent].map((field) => {
                    const checked = isFieldEnabled(activeProfile.config, ent, field);
                    return (
                      <label
                        key={field}
                        className="flex items-center gap-2 rounded-md border border-border bg-muted/30 px-3 py-2 text-xs cursor-pointer"
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(v) => toggleField(ent, field, !!v)}
                        />
                        <span className="text-foreground">{field}</span>
                      </label>
                    );
                  })}
                </div>
              </TabsContent>
            ))}
          </Tabs>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="outline" size="sm" onClick={resetActiveDefaults}>
            <RotateCcw className="mr-1 h-3.5 w-3.5" /> Reset profile to defaults
          </Button>
          <Button size="sm" onClick={save} disabled={saving}>
            {saving ? (
              <>
                <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> Saving…
              </>
            ) : (
              <>
                <Save className="mr-1 h-3.5 w-3.5" /> Save
              </>
            )}
          </Button>
        </div>
      </CardContent>
      {deleteDialog}
    </Card>
  );
}
