import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { FIELD_DEFAULTS, FIELD_LABELS, normalizeValue } from "@/data/fieldDefaults";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Plus, X, RotateCcw, Check } from "lucide-react";

interface SuggestionRow {
  id: string;
  field_name: string;
  value: string;
  status: string;
  created_by: string;
}

export default function OptionsManager() {
  const [selectedField, setSelectedField] = useState<string>("location");
  const [suggestions, setSuggestions] = useState<SuggestionRow[]>([]);
  const [newValue, setNewValue] = useState("");
  const { toast } = useToast();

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
  // Active static = not disabled
  const activeStatic = staticDefaults.filter(
    (d) => !disabled.some((dis) => dis.value.toLowerCase() === d.toLowerCase())
  );
  const disabledStatic = staticDefaults.filter(
    (d) => disabled.some((dis) => dis.value.toLowerCase() === d.toLowerCase())
  );

  const handleApprove = async (id: string, value: string) => {
    await supabase.from("field_suggestions").update({ status: "approved" } as any).eq("id", id);
    toast({ title: `"${value}" approved ✅` });
    fetchSuggestions();
  };

  const handleReject = async (id: string) => {
    await supabase.from("field_suggestions").update({ status: "rejected" } as any).eq("id", id);
    fetchSuggestions();
  };

  const handleDisableStatic = async (value: string) => {
    // Insert a "disabled" entry for this static default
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
    // Remove the disabled entry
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
    // Check duplicates
    const exists =
      staticDefaults.some((d) => d.toLowerCase() === normalized.toLowerCase()) ||
      approved.some((a) => a.value.toLowerCase() === normalized.toLowerCase());
    if (exists) {
      toast({ title: "Already exists", variant: "destructive" });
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
            className="cursor-pointer"
            onClick={() => setSelectedField(f)}
          >
            {FIELD_LABELS[f]}
            {suggestions.filter((s) => s.field_name === f && s.status === "pending").length > 0 && (
              <span className="ml-1 inline-flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[8px] text-destructive-foreground">
                {suggestions.filter((s) => s.field_name === f && s.status === "pending").length}
              </span>
            )}
          </Badge>
        ))}
      </div>

      {/* Pending suggestions */}
      {pending.length > 0 && (
        <Card className="border-amber-300">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-amber-700">⏳ Pending Suggestions ({pending.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {pending.map((s) => (
              <div key={s.id} className="flex items-center justify-between rounded-md border p-2">
                <div>
                  <p className="text-sm font-medium">{s.value}</p>
                  <p className="text-[10px] text-muted-foreground">By: {s.created_by}</p>
                </div>
                <div className="flex gap-1">
                  <Button size="icon" variant="ghost" className="h-7 w-7 text-green-600" onClick={() => handleApprove(s.id, s.value)}>
                    <Check className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => handleReject(s.id)}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Add new option */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Add New Option</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <Input
              placeholder={`Add new ${FIELD_LABELS[selectedField]?.toLowerCase()} option...`}
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAddNew()}
              className="flex-1"
            />
            <Button size="sm" onClick={handleAddNew}>
              <Plus className="mr-1 h-3 w-3" /> Add
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Active options */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">
            Active Options ({activeStatic.length + approved.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {/* Static defaults */}
          {activeStatic.length > 0 && (
            <div>
              <Label className="text-[10px] text-muted-foreground mb-2 block">Built-in defaults</Label>
              <div className="flex flex-wrap gap-1.5">
                {activeStatic.map((opt) => (
                  <Badge key={opt} variant="outline" className="gap-1 text-xs">
                    {opt}
                    <X
                      className="h-3 w-3 cursor-pointer text-muted-foreground hover:text-destructive"
                      onClick={() => handleDisableStatic(opt)}
                    />
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Admin/User-added approved */}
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
                    <X
                      className="h-3 w-3 cursor-pointer"
                      onClick={() => handleRemoveApproved(s.id, s.value)}
                    />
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
