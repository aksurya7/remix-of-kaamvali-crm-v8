import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Trash2, Edit, Check, X } from "lucide-react";
import { SystemFlagBadges, isProtectedDelete, isProtectedRename } from "./SystemFlags";
import { useDeleteConfirm } from "@/hooks/useDeleteConfirm";

interface Reason {
  id: string;
  name: string;
  is_active: boolean;
  sort_order: number;
  is_system?: boolean;
  is_locked?: boolean;
  is_default?: boolean;
}

interface Props {
  table: "lost_reasons" | "hold_reasons";
  title: string;
}

export default function ReasonsManager({ table, title }: Props) {
  const [reasons, setReasons] = useState<Reason[]>([]);
  const [newName, setNewName] = useState("");
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const { toast } = useToast();
  const { confirmDelete, dialog: deleteDialog } = useDeleteConfirm();

  useEffect(() => { load(); }, []);

  const load = async () => {
    const { data } = await supabase.from(table).select("*").order("sort_order");
    if (data) setReasons(data as Reason[]);
  };

  const add = async () => {
    if (!newName.trim()) return;
    const maxOrder = reasons.reduce((m, r) => Math.max(m, r.sort_order), 0);
    await supabase.from(table).insert({ name: newName.trim(), sort_order: maxOrder + 1 } as any);
    setNewName("");
    toast({ title: "Reason added" });
    load();
  };

  const remove = async (r: Reason) => {
    if (isProtectedDelete(r)) {
      toast({ title: "Core reason", description: "System reasons cannot be deleted.", variant: "destructive" });
      return;
    }
    if (!(await confirmDelete({ entityName: r.name, entityType: "reason", isPermanent: true }))) return;
    const { error } = await supabase.from(table).delete().eq("id", r.id);
    if (error) { toast({ title: "Cannot delete", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Reason deleted" });
    load();
  };

  const saveEdit = async () => {
    if (!editId || !editName.trim()) return;
    const { error } = await supabase.from(table).update({ name: editName.trim() } as any).eq("id", editId);
    if (error) { toast({ title: "Cannot rename", description: error.message, variant: "destructive" }); return; }
    setEditId(null);
    toast({ title: "Reason updated" });
    load();
  };

  return (
    <Card>
      <CardHeader><CardTitle className="text-sm">{title} ({reasons.length})</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <div className="flex gap-2">
          <Input placeholder="New reason..." value={newName} onChange={(e) => setNewName(e.target.value)} className="flex-1" onKeyDown={(e) => e.key === "Enter" && add()} />
          <Button size="sm" onClick={add}><Plus className="mr-1 h-3 w-3" /> Add</Button>
        </div>
        <div className="space-y-1">
          {reasons.map((r) => {
            const locked = isProtectedRename(r);
            const protectedDel = isProtectedDelete(r);
            return (
              <div key={r.id} className="flex items-center gap-2 rounded-md border p-2">
                {editId === r.id ? (
                  <>
                    <Input value={editName} onChange={(e) => setEditName(e.target.value)} className="flex-1 h-8 text-sm" readOnly={locked} />
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={saveEdit}><Check className="h-3 w-3" /></Button>
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setEditId(null)}><X className="h-3 w-3" /></Button>
                  </>
                ) : (
                  <>
                    <span className="flex-1 text-sm">{r.name}</span>
                    <SystemFlagBadges row={r} />
                    {!locked && (
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => { setEditId(r.id); setEditName(r.name); }}>
                        <Edit className="h-3 w-3" />
                      </Button>
                    )}
                    {!protectedDel && (
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => remove(r)}>
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    )}
                  </>
                )}
              </div>
            );
          })}
          {reasons.length === 0 && <p className="text-xs text-muted-foreground text-center py-2">No reasons added yet.</p>}
        </div>
      </CardContent>
      {deleteDialog}
    </Card>
  );
}
