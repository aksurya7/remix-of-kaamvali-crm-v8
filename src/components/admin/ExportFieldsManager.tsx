import { useEffect, useMemo, useState } from "react";
import { Loader2, Save, RotateCcw } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  EXPORT_FIELDS,
  type ExportEntityKey,
  type ExportFieldConfig,
  defaultExportFieldConfig,
  isFieldEnabled,
} from "@/lib/exportFields";

const ENTITY_LABELS: Record<ExportEntityKey, string> = {
  maids: "Maids",
  clients: "Clients",
  requirements: "Requirements",
};

export default function ExportFieldsManager() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settingsId, setSettingsId] = useState<string | null>(null);
  const [config, setConfig] = useState<ExportFieldConfig>(defaultExportFieldConfig());

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from("company_settings")
        .select("id, export_field_config")
        .limit(1)
        .maybeSingle();
      if (error) {
        toast({ title: "Failed to load settings", description: error.message, variant: "destructive" });
      } else if (data) {
        setSettingsId(data.id);
        const stored = (data.export_field_config as ExportFieldConfig) || {};
        // Merge stored config over defaults so newly added fields default to ON.
        const merged = defaultExportFieldConfig();
        for (const ent of Object.keys(EXPORT_FIELDS) as ExportEntityKey[]) {
          merged[ent] = { ...merged[ent], ...(stored[ent] || {}) };
        }
        setConfig(merged);
      }
      setLoading(false);
    })();
  }, [toast]);

  const toggle = (entity: ExportEntityKey, field: string, value: boolean) => {
    setConfig((prev) => ({
      ...prev,
      [entity]: { ...(prev[entity] || {}), [field]: value },
    }));
  };

  const setAll = (entity: ExportEntityKey, value: boolean) => {
    setConfig((prev) => ({
      ...prev,
      [entity]: Object.fromEntries(EXPORT_FIELDS[entity].map((f) => [f, value])),
    }));
  };

  const resetDefaults = () => setConfig(defaultExportFieldConfig());

  const save = async () => {
    setSaving(true);
    try {
      let id = settingsId;
      if (!id) {
        const { data, error } = await supabase
          .from("company_settings")
          .insert({ export_field_config: config as any })
          .select("id")
          .single();
        if (error) throw error;
        id = data.id;
        setSettingsId(id);
      } else {
        const { error } = await supabase
          .from("company_settings")
          .update({ export_field_config: config as any })
          .eq("id", id);
        if (error) throw error;
      }
      toast({ title: "Saved", description: "Export field settings updated." });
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
      const on = EXPORT_FIELDS[ent].filter((f) => isFieldEnabled(config, ent, f)).length;
      out[ent] = { on, total };
    }
    return out;
  }, [config]);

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
        <CardTitle className="text-sm">Export Field Visibility</CardTitle>
        <p className="text-xs text-muted-foreground">
          Choose which columns appear in CSV / Excel exports. New fields are enabled by default.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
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
                  const checked = isFieldEnabled(config, ent, field);
                  return (
                    <label
                      key={field}
                      className="flex items-center gap-2 rounded-md border border-border bg-muted/30 px-3 py-2 text-xs cursor-pointer"
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(v) => toggle(ent, field, !!v)}
                      />
                      <span className="text-foreground">{field}</span>
                    </label>
                  );
                })}
              </div>
            </TabsContent>
          ))}
        </Tabs>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="outline" size="sm" onClick={resetDefaults}>
            <RotateCcw className="mr-1 h-3.5 w-3.5" /> Reset to defaults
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
    </Card>
  );
}
