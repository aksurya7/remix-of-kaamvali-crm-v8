// PHASE EDIT.1A — Admin manager for edit_reasons vocabulary
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Edit, Check, X } from "lucide-react";
import { useDeleteConfirm } from "@/hooks/useDeleteConfirm";

interface Row {
  id: string;
  category: string;
  label: string;
  is_active: boolean;
  is_system: boolean;
  requires_note: boolean;
  sort_order: number;
}

const CATEGORIES = ["general", "maid", "client", "contract", "payment"];

export default function EditReasonsManager() {
  const [rows, setRows] = useState<Row[]>([]);
  const [category, setCategory] = useState("general");
  const [newLabel, setNewLabel] = useState("");
  const [newRequiresNote, setNewRequiresNote] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState("");
  const { toast } = useToast();
  const { confirmDelete, dialog } = useDeleteConfirm();

  const load = async () => {
    const { data } = await (supabase.from as any)("edit_reasons")
      .select("*")
      .order("category", { ascending: true })
      .order("sort_order", { ascending: true });
    setRows((data as Row[]) || []);
  };
  useEffect(() => { load(); }, []);

  const filtered = rows.filter((r) => r.category === category);

  const add = async () => {
    if (!newLabel.trim()) return;
    const max = filtered.reduce((m, r) => Math.max(m, r.sort_order), 0);
    const { error } = await (supabase.from as any)("edit_reasons").insert({
      category, label: newLabel.trim(), requires_note: newRequiresNote, sort_order: max + 10,
    });
    if (error) { toast({ title: "Failed", description: error.message, variant: "destructive" }); return; }
    setNewLabel(""); setNewRequiresNote(false);
    toast({ title: "Reason added" });
    load();
  };

  const toggleActive = async (r: Row) => {
    await (supabase.from as any)("edit_reasons").update({ is_active: !r.is_active }).eq("id", r.id);
    load();
  };

  const toggleNote = async (r: Row) => {
    await (supabase.from as any)("edit_reasons").update({ requires_note: !r.requires_note }).eq("id", r.id);
    load();
  };

  const saveEdit = async () => {
    if (!editId || !editLabel.trim()) return;
    await (supabase.from as any)("edit_reasons").update({ label: editLabel.trim() }).eq("id", editId);
    setEditId(null);
    load();
  };

  const remove = async (r: Row) => {
    if (r.is_system) { toast({ title: "System reason", description: "Cannot delete a system reason.", variant: "destructive" }); return; }
    if (!(await confirmDelete({ entityName: r.label, entityType: "edit reason", isPermanent: true }))) return;
    await (supabase.from as any)("edit_reasons").delete().eq("id", r.id);
    toast({ title: "Reason deleted" });
    load();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm flex items-center justify-between">
          <span>Edit Reasons</span>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="w-[150px] h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {CATEGORIES.map((c) => (
                <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex gap-2 items-center">
          <Input
            placeholder="New reason label…"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            className="flex-1 h-8 text-sm"
            onKeyDown={(e) => e.key === "Enter" && add()}
          />
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Switch checked={newRequiresNote} onCheckedChange={setNewRequiresNote} />
            Note required
          </label>
          <Button size="sm" onClick={add}><Plus className="mr-1 h-3 w-3" /> Add</Button>
        </div>

        <div className="space-y-1">
          {filtered.map((r) => (
            <div key={r.id} className="flex items-center gap-2 rounded-md border p-2">
              {editId === r.id ? (
                <>
                  <Input value={editLabel} onChange={(e) => setEditLabel(e.target.value)} className="flex-1 h-8 text-sm" />
                  <Button size="icon" variant="ghost" className="h-7 w-7" onClick={saveEdit}><Check className="h-3 w-3" /></Button>
                  <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setEditId(null)}><X className="h-3 w-3" /></Button>
                </>
              ) : (
                <>
                  <span className="flex-1 text-sm">{r.label}</span>
                  {r.is_system && <Badge variant="outline" className="text-[10px]">system</Badge>}
                  {!r.is_active && <Badge variant="secondary" className="text-[10px]">inactive</Badge>}
                  <label className="flex items-center gap-1 text-[10px] text-muted-foreground">
                    <Switch checked={r.requires_note} onCheckedChange={() => toggleNote(r)} />
                    note
                  </label>
                  <label className="flex items-center gap-1 text-[10px] text-muted-foreground">
                    <Switch checked={r.is_active} onCheckedChange={() => toggleActive(r)} />
                    active
                  </label>
                  <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => { setEditId(r.id); setEditLabel(r.label); }}>
                    <Edit className="h-3 w-3" />
                  </Button>
                  {!r.is_system && (
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => remove(r)}>
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  )}
                </>
              )}
            </div>
          ))}
          {filtered.length === 0 && <p className="text-xs text-muted-foreground text-center py-2">No reasons in this category yet.</p>}
        </div>
      </CardContent>
      {dialog}
    </Card>
  );
}
