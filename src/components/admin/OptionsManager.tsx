import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { FIELD_DEFAULTS, FIELD_LABELS, LOCKED_FIELDS, normalizeValue, findFuzzyMatch } from "@/data/fieldDefaults";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Plus, X, RotateCcw, Check, Lock, Pencil } from "lucide-react";

interface SuggestionRow {
  id: string;
  field_name: string;
  value: string;
  status: string;
  created_by: string;
  corrected_value?: string | null;
}

export default function OptionsManager() {
  const [selectedField, setSelectedField] = useState<string>("location");
  const [suggestions, setSuggestions] = useState<SuggestionRow[]>([]);
  const [newValue, setNewValue] = useState("");
  const [fuzzyHint, setFuzzyHint] = useState<string | null>(null);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const { toast } = useToast();

  const isLocked = LOCKED_FIELDS.has(selectedField);

  const fetchSuggestions = async () => {
    const { data } = await supabase
      .from("field_suggestions")
      .select("*")
      .order("created_at", { ascending: false });
    setSuggestions((data as any[] as SuggestionRow[]) || []);
  };

  useEffect(() => {
    fetchSuggestions();
  }, []);

  const fieldSuggestions = suggestions.filter((s) => s.field_name === selectedField);
  const approved = fieldSuggestions.filter((s) => s.status === "approved");
  const disabled = fieldSuggestions.filter((s) => s.status === "disabled");
  const pending = fieldSuggestions.filter((s) => s.status === "pending");

  const staticDefaults = FIELD_DEFAULTS[selectedField] || [];
  const activeStatic = staticDefaults.filter(
    (d) => !disabled.some((dis) => dis.value.toLowerCase() === d.toLowerCase())
  );
  const disabledStatic = staticDefaults.filter(
    (d) => disabled.some((dis) => dis.value.toLowerCase() === d.toLowerCase())
  );

  // All active options for fuzzy matching
  const allActiveOptions = [...activeStatic, ...approved.map((a) => a.value)];

  /**
   * Cascade rename across all entity tables when admin corrects spelling.
   * Replaces every record that contains the wrong variant with the corrected value.
   */
  const cascadeRename = async (fieldKey: string, oldValue: string, newValue: string) => {
    if (oldValue.toLowerCase() === newValue.toLowerCase()) return { count: 0 };
    let total = 0;

    // Community is field_name = "community:<religion>"
    if (fieldKey.startsWith("community")) {
      // Update communities table itself (rename canonical row)
      await supabase.from("communities").update({ name: newValue } as any).ilike("name", oldValue);
      // Cascade to maids.community
      const { data: maidRows } = await supabase.from("maids").select("id").ilike("community", oldValue);
      if (maidRows?.length) {
        await supabase.from("maids").update({ community: newValue } as any).ilike("community", oldValue);
        total += maidRows.length;
      }
      // Cascade to clients.pref_caste
      const { data: cliRows } = await supabase.from("clients").select("id").ilike("pref_caste", oldValue);
      if (cliRows?.length) {
        await supabase.from("clients").update({ pref_caste: newValue } as any).ilike("pref_caste", oldValue);
        total += cliRows.length;
      }
      return { count: total };
    }

    if (fieldKey === "religion") {
      await supabase.from("religions").update({ name: newValue } as any).ilike("name", oldValue);
      const { data: maidRows } = await supabase.from("maids").select("id").ilike("religion", oldValue);
      if (maidRows?.length) {
        await supabase.from("maids").update({ religion: newValue } as any).ilike("religion", oldValue);
        total += maidRows.length;
      }
      const { data: cliRows } = await supabase.from("clients").select("id").ilike("pref_religion", oldValue);
      if (cliRows?.length) {
        await supabase.from("clients").update({ pref_religion: newValue } as any).ilike("pref_religion", oldValue);
        total += cliRows.length;
      }
      return { count: total };
    }

    if (fieldKey === "lead_source") {
      await supabase.from("lead_sources").update({ name: newValue } as any).ilike("name", oldValue);
      const { data: m } = await supabase.from("maids").select("id").ilike("lead_source", oldValue);
      if (m?.length) { await supabase.from("maids").update({ lead_source: newValue } as any).ilike("lead_source", oldValue); total += m.length; }
      const { data: c } = await supabase.from("clients").select("id").ilike("lead_source", oldValue);
      if (c?.length) { await supabase.from("clients").update({ lead_source: newValue } as any).ilike("lead_source", oldValue); total += c.length; }
      return { count: total };
    }

    if (fieldKey === "lost_reason") {
      await supabase.from("lost_reasons").update({ name: newValue } as any).ilike("name", oldValue);
      const { data: c } = await supabase.from("clients").select("id").ilike("lost_reason", oldValue);
      if (c?.length) { await supabase.from("clients").update({ lost_reason: newValue } as any).ilike("lost_reason", oldValue); total += c.length; }
      const { data: r } = await supabase.from("client_requirements").select("id").ilike("pipeline_reason", oldValue);
      if (r?.length) { await supabase.from("client_requirements").update({ pipeline_reason: newValue } as any).ilike("pipeline_reason", oldValue); total += r.length; }
      return { count: total };
    }

    if (fieldKey === "hold_reason") {
      await supabase.from("hold_reasons").update({ name: newValue } as any).ilike("name", oldValue);
      const { data: c } = await supabase.from("clients").select("id").ilike("hold_reason", oldValue);
      if (c?.length) { await supabase.from("clients").update({ hold_reason: newValue } as any).ilike("hold_reason", oldValue); total += c.length; }
      return { count: total };
    }

    if (fieldKey === "state" || fieldKey === "city" || fieldKey === "area" || fieldKey === "location") {
      // Also rename canonical row in master tables
      const masterTable = fieldKey === "state" ? "states" : fieldKey === "city" ? "cities" : fieldKey === "area" ? "areas" : null;
      if (masterTable) {
        await supabase.from(masterTable as any).update({ name: newValue } as any).ilike("name", oldValue);
      }
      // Cascade across address fields
      const fieldMap: Record<string, { maid: string; cli: string; req: string }> = {
        state: { maid: "address_state", cli: "address_state", req: "hiring_address_state" },
        city: { maid: "address_city", cli: "address_city", req: "hiring_address_city" },
        area: { maid: "address_area", cli: "address_area", req: "hiring_address_area" },
        location: { maid: "work_area", cli: "location", req: "location" },
      };
      const map = fieldMap[fieldKey];
      const { data: m } = await supabase.from("maids").select("id").ilike(map.maid, oldValue);
      if (m?.length) { await supabase.from("maids").update({ [map.maid]: newValue } as any).ilike(map.maid, oldValue); total += m.length; }
      const { data: c } = await supabase.from("clients").select("id").ilike(map.cli, oldValue);
      if (c?.length) { await supabase.from("clients").update({ [map.cli]: newValue } as any).ilike(map.cli, oldValue); total += c.length; }
      const { data: r } = await supabase.from("client_requirements").select("id").ilike(map.req, oldValue);
      if (r?.length) { await supabase.from("client_requirements").update({ [map.req]: newValue } as any).ilike(map.req, oldValue); total += r.length; }
      return { count: total };
    }

    return { count: 0 };
  };

  const handleApprove = async (id: string, originalValue: string) => {
    // Use admin-corrected value if edited, otherwise original
    const finalValue = (edits[id] ?? originalValue).trim();
    if (!finalValue) {
      toast({ title: "Value cannot be empty", variant: "destructive" });
      return;
    }
    const normalized = normalizeValue(finalValue);

    // Fuzzy check before approving (against active options)
    const match = findFuzzyMatch(normalized, allActiveOptions);
    if (match && match.toLowerCase() !== normalized.toLowerCase()) {
      toast({ title: "Similar exists", description: `"${match}" already exists. Rejecting duplicate.`, variant: "destructive" });
      await supabase.from("field_suggestions").update({ status: "rejected" } as any).eq("id", id);
      fetchSuggestions();
      return;
    }

    const wasCorrected = normalized.toLowerCase() !== originalValue.toLowerCase();

    await supabase
      .from("field_suggestions")
      .update({ status: "approved", value: normalized, corrected_value: wasCorrected ? normalized : null } as any)
      .eq("id", id);

    // 🔁 Cascade rename across all live records using the wrong variant
    let cascadeNote = "";
    if (wasCorrected) {
      const { count } = await cascadeRename(selectedField, originalValue, normalized);
      if (count > 0) cascadeNote = ` (${count} record${count > 1 ? "s" : ""} updated)`;
    }

    toast({ title: `"${normalized}" approved ✅${cascadeNote}` });
    setEdits((prev) => { const { [id]: _, ...rest } = prev; return rest; });
    fetchSuggestions();
  };

  const handleReject = async (id: string) => {
    await supabase.from("field_suggestions").update({ status: "rejected" } as any).eq("id", id);
    fetchSuggestions();
  };

  const handleDisableStatic = async (value: string) => {
    await supabase.from("field_suggestions").insert({
      field_name: selectedField,
      value,
      status: "disabled",
      created_by: "Admin",
    } as any);
    toast({ title: `"${value}" hidden from dropdown` });
    fetchSuggestions();
  };

  const handleReEnable = async (value: string) => {
    await supabase
      .from("field_suggestions")
      .delete()
      .eq("field_name", selectedField)
      .eq("status", "disabled")
      .ilike("value", value);
    toast({ title: `"${value}" re-enabled` });
    fetchSuggestions();
  };

  const handleRemoveApproved = async (id: string, value: string) => {
    await supabase.from("field_suggestions").delete().eq("id", id);
    toast({ title: `"${value}" removed` });
    fetchSuggestions();
  };

  const handleAddNew = async () => {
    if (!newValue.trim()) return;
    const normalized = normalizeValue(newValue);

    // Fuzzy duplicate check
    const match = findFuzzyMatch(normalized, allActiveOptions);
    if (match) {
      setFuzzyHint(match);
      return;
    }

    await supabase.from("field_suggestions").insert({
      field_name: selectedField,
      value: normalized,
      status: "approved",
      created_by: "Admin",
    } as any);
    toast({ title: `"${normalized}" added ✅` });
    setNewValue("");
    setFuzzyHint(null);
    fetchSuggestions();
  };

  const allFields = Object.keys(FIELD_LABELS);

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">
        Manage all dropdown options across the app. Add new options, hide defaults, approve user suggestions.
      </p>

      {/* Field selector */}
      <div className="flex flex-wrap gap-2">
        {allFields.map((f) => (
          <Badge
            key={f}
            variant={selectedField === f ? "default" : "outline"}
            className="cursor-pointer gap-1"
            onClick={() => { setSelectedField(f); setFuzzyHint(null); setNewValue(""); }}
          >
            {LOCKED_FIELDS.has(f) && <Lock className="h-3 w-3" />}
            {FIELD_LABELS[f]}
            {suggestions.filter((s) => s.field_name === f && s.status === "pending").length > 0 && (
              <span className="ml-1 inline-flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[8px] text-destructive-foreground">
                {suggestions.filter((s) => s.field_name === f && s.status === "pending").length}
              </span>
            )}
          </Badge>
        ))}
      </div>

      {/* Locked field notice */}
      {isLocked && (
        <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-xs dark:bg-amber-950/30 dark:border-amber-700">
          <p className="text-amber-800 dark:text-amber-300 flex items-center gap-1">
            <Lock className="h-3 w-3" /> This field is system-managed. You can hide/re-enable values but cannot add custom options.
          </p>
        </div>
      )}

      {/* Pending suggestions */}
      {pending.length > 0 && (
        <Card className="border-amber-300">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-amber-700">⏳ Pending Suggestions ({pending.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {pending.map((s) => {
              const editVal = edits[s.id] ?? s.value;
              const isEditing = editingId === s.id;
              const isEdited = editVal.trim() !== s.value.trim();
              return (
                <div key={s.id} className="flex items-center justify-between gap-2 rounded-md border p-2">
                  <div className="flex-1 min-w-0 space-y-1">
                    {isEditing ? (
                      <Input
                        autoFocus
                        value={editVal}
                        onChange={(e) => setEdits((p) => ({ ...p, [s.id]: e.target.value }))}
                        onKeyDown={(e) => { if (e.key === "Enter") { handleApprove(s.id, s.value); setEditingId(null); } }}
                        className="h-7 text-sm font-medium"
                        placeholder="Edit value..."
                      />
                    ) : (
                      <p className="text-sm font-medium truncate">{editVal}</p>
                    )}
                    <p className="text-[10px] text-muted-foreground">
                      By: {s.created_by} · Field: {s.field_name}
                      {isEdited && <span className="ml-2 text-amber-600">✏️ Edited from "{s.value}"</span>}
                    </p>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <Button size="icon" variant="ghost" className="h-7 w-7" title={isEditing ? "Done editing" : "Edit value"}
                      onClick={() => setEditingId(isEditing ? null : s.id)}>
                      <Pencil className={`h-4 w-4 ${isEditing ? "text-primary" : "text-muted-foreground"}`} />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-green-600"
                      title={isEdited ? `Save & Approve as "${editVal.trim()}"` : "Approve"}
                      onClick={() => { handleApprove(s.id, s.value); setEditingId(null); }}>
                      <Check className="h-4 w-4" />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" title="Reject" onClick={() => handleReject(s.id)}>
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Add new option — hidden for locked fields */}
      {!isLocked && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Add New Option</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex gap-2">
              <Input
                placeholder={`Add new ${FIELD_LABELS[selectedField]?.toLowerCase()} option...`}
                value={newValue}
                onChange={(e) => { setNewValue(e.target.value); setFuzzyHint(null); }}
                onKeyDown={(e) => e.key === "Enter" && handleAddNew()}
                className="flex-1"
              />
              <Button size="sm" onClick={handleAddNew}>
                <Plus className="mr-1 h-3 w-3" /> Add
              </Button>
            </div>
            {fuzzyHint && (
              <div className="rounded-md border border-amber-300 bg-amber-50 p-2 text-xs dark:bg-amber-950/30 dark:border-amber-700">
                <p className="text-amber-800 dark:text-amber-300">
                  ⚠️ Similar option already exists: <strong>{fuzzyHint}</strong>
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Active options */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">
            Active Options ({activeStatic.length + approved.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {activeStatic.length > 0 && (
            <div>
              <Label className="text-[10px] text-muted-foreground mb-2 block">Built-in defaults</Label>
              <div className="flex flex-wrap gap-1.5">
                {activeStatic.map((opt) => (
                  <Badge key={opt} variant="outline" className="gap-1 text-xs">
                    {opt}
                    {!isLocked && (
                      <X
                        className="h-3 w-3 cursor-pointer text-muted-foreground hover:text-destructive"
                        onClick={() => handleDisableStatic(opt)}
                      />
                    )}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {approved.length > 0 && (
            <div>
              <Label className="text-[10px] text-muted-foreground mb-2 block">Custom added</Label>
              <div className="flex flex-wrap gap-1.5">
                {approved.map((s) => (
                  <Badge
                    key={s.id}
                    variant="default"
                    className="gap-1 text-xs bg-green-100 text-green-700 hover:bg-green-200 border border-green-300"
                  >
                    {s.value}
                    <span className="text-[8px] opacity-60">({s.created_by})</span>
                    {!isLocked && (
                      <X
                        className="h-3 w-3 cursor-pointer"
                        onClick={() => handleRemoveApproved(s.id, s.value)}
                      />
                    )}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Disabled/Hidden options */}
      {disabledStatic.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Hidden Options ({disabledStatic.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-1.5">
              {disabledStatic.map((opt) => (
                <Badge key={opt} variant="secondary" className="gap-1 text-xs opacity-60">
                  {opt}
                  <RotateCcw
                    className="h-3 w-3 cursor-pointer hover:text-primary"
                    onClick={() => handleReEnable(opt)}
                  />
                </Badge>
              ))}
            </div>
            <p className="mt-2 text-[10px] text-muted-foreground">Click ↺ to re-enable</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
