import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, Edit, Check, X } from "lucide-react";
import { SystemFlagBadges, isProtectedDelete, isProtectedRename } from "./SystemFlags";
import { useDeleteConfirm } from "@/hooks/useDeleteConfirm";

interface Stage {
  id: string;
  name: string;
  category: string;
  sort_order: number;
  is_default: boolean;
  is_system?: boolean;
  is_locked?: boolean;
}

const CATEGORIES = [
  { value: "initial", label: "Initial" },
  { value: "active", label: "Active" },
  { value: "closed", label: "Closed" },
];

const catColor = (c: string) => {
  switch (c) {
    case "initial": return "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300";
    case "active": return "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300";
    case "closed": return "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300";
    default: return "bg-secondary text-secondary-foreground";
  }
};

export default function PipelineStagesManager() {
  const [stages, setStages] = useState<Stage[]>([]);
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("active");
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const { toast } = useToast();
  const { confirmDelete, dialog: deleteDialog } = useDeleteConfirm();

  useEffect(() => { load(); }, []);

  const load = async () => {
    const { data } = await supabase.from("pipeline_stages").select("*").order("sort_order");
    if (data) setStages(data as Stage[]);
  };

  const add = async () => {
    if (!newName.trim()) return;
    const maxOrder = stages.reduce((m, s) => Math.max(m, s.sort_order), 0);
    await supabase.from("pipeline_stages").insert({ name: newName.trim(), category: newCategory, sort_order: maxOrder + 1 });
    setNewName("");
    toast({ title: "Stage added" });
    load();
  };

  const remove = async (s: Stage) => {
    if (isProtectedDelete(s)) {
      toast({ title: "Core stage", description: "System pipeline stages cannot be deleted.", variant: "destructive" });
      return;
    }
    if (!(await confirmDelete({ entityName: s.name, entityType: "pipeline stage", isPermanent: true }))) return;
    const { error } = await supabase.from("pipeline_stages").delete().eq("id", s.id);
    if (error) { toast({ title: "Cannot delete", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Stage deleted" });
    load();
  };

  const saveEdit = async () => {
    if (!editId || !editName.trim()) return;
    const { error } = await supabase.from("pipeline_stages").update({ name: editName.trim(), category: editCategory }).eq("id", editId);
    if (error) { toast({ title: "Cannot rename", description: error.message, variant: "destructive" }); return; }
    setEditId(null);
    toast({ title: "Stage updated" });
    load();
  };

  const moveStage = async (index: number, dir: -1 | 1) => {
    const swapIndex = index + dir;
    if (swapIndex < 0 || swapIndex >= stages.length) return;
    const a = stages[index];
    const b = stages[swapIndex];
    await Promise.all([
      supabase.from("pipeline_stages").update({ sort_order: b.sort_order }).eq("id", a.id),
      supabase.from("pipeline_stages").update({ sort_order: a.sort_order }).eq("id", b.id),
    ]);
    load();
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader><CardTitle className="text-sm">Add Pipeline Stage</CardTitle></CardHeader>
        <CardContent>
          <div className="flex gap-2 items-end">
            <Input placeholder="Stage name..." value={newName} onChange={(e) => setNewName(e.target.value)} className="flex-1" onKeyDown={(e) => e.key === "Enter" && add()} />
            <Select value={newCategory} onValueChange={setNewCategory}>
              <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button size="sm" onClick={add}><Plus className="mr-1 h-3 w-3" /> Add</Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-sm">Pipeline Stages ({stages.length})</CardTitle></CardHeader>
        <CardContent className="space-y-1">
          {stages.map((s, i) => {
            const locked = isProtectedRename(s);
            const protectedDel = isProtectedDelete(s);
            return (
              <div key={s.id} className="flex items-center gap-2 rounded-md border p-2">
                <div className="flex flex-col gap-0.5">
                  <button className="text-muted-foreground hover:text-foreground text-xs" onClick={() => moveStage(i, -1)} disabled={i === 0}>▲</button>
                  <button className="text-muted-foreground hover:text-foreground text-xs" onClick={() => moveStage(i, 1)} disabled={i === stages.length - 1}>▼</button>
                </div>
                {editId === s.id ? (
                  <>
                    <Input value={editName} onChange={(e) => setEditName(e.target.value)} className="flex-1 h-8 text-sm" readOnly={locked} />
                    <Select value={editCategory} onValueChange={setEditCategory}>
                      <SelectTrigger className="w-28 h-8"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {CATEGORIES.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={saveEdit}><Check className="h-3 w-3" /></Button>
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setEditId(null)}><X className="h-3 w-3" /></Button>
                  </>
                ) : (
                  <>
                    <span className="flex-1 text-sm font-medium">{s.name}</span>
                    <SystemFlagBadges row={s} />
                    <Badge className={`text-[10px] ${catColor(s.category)}`}>{s.category}</Badge>
                    {!locked && (
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => { setEditId(s.id); setEditName(s.name); setEditCategory(s.category); }}>
                        <Edit className="h-3 w-3" />
                      </Button>
                    )}
                    {!protectedDel && (
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => remove(s)}>
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    )}
                  </>
                )}
              </div>
            );
          })}
          {stages.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">No stages. Add one above.</p>}
        </CardContent>
      </Card>
      {deleteDialog}
    </div>
  );
}
