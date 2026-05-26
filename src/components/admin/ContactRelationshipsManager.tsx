// PHASE 3 — Admin manager for contact_relationships vocabulary
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Edit, Check, X } from "lucide-react";
import { useDeleteConfirm } from "@/hooks/useDeleteConfirm";

interface Row {
  id: string;
  name: string;
  sort_order: number;
  is_active: boolean;
  is_system: boolean;
  is_locked: boolean;
}

export default function ContactRelationshipsManager() {
  const [rows, setRows] = useState<Row[]>([]);
  const [newName, setNewName] = useState("");
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const { toast } = useToast();
  const { confirmDelete, dialog } = useDeleteConfirm();

  const load = async () => {
    const { data } = await (supabase.from as any)("contact_relationships")
      .select("*").order("sort_order", { ascending: true });
    setRows((data as Row[]) || []);
  };
  useEffect(() => { load(); }, []);

  const add = async () => {
    if (!newName.trim()) return;
    const nextOrder = (rows[rows.length - 1]?.sort_order ?? 0) + 10;
    const { error } = await (supabase.from as any)("contact_relationships")
      .insert({ name: newName.trim(), sort_order: nextOrder });
    if (error) { toast({ title: "Add failed", description: error.message, variant: "destructive" }); return; }
    setNewName(""); await load();
    toast({ title: "Relationship added" });
  };

  const saveEdit = async (id: string) => {
    const { error } = await (supabase.from as any)("contact_relationships")
      .update({ name: editName.trim() }).eq("id", id);
    if (error) { toast({ title: "Save failed", description: error.message, variant: "destructive" }); return; }
    setEditId(null); await load();
  };

  const toggle = async (r: Row) => {
    await (supabase.from as any)("contact_relationships").update({ is_active: !r.is_active }).eq("id", r.id);
    await load();
  };

  const remove = (r: Row) => confirmDelete({
    title: "Delete relationship?",
    description: `"${r.name}" will no longer be selectable. Existing contacts keep this label.`,
    onConfirm: async () => {
      const { error } = await (supabase.from as any)("contact_relationships").delete().eq("id", r.id);
      if (error) { toast({ title: "Delete failed", description: error.message, variant: "destructive" }); return; }
      await load();
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Contact Relationships</CardTitle>
        <p className="text-xs text-muted-foreground">Labels used for maid emergency / family contacts.</p>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex gap-2">
          <Input placeholder="e.g. Uncle, Landlord…" value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
          <Button onClick={add}><Plus className="h-4 w-4 mr-1" /> Add</Button>
        </div>
        <div className="border rounded-md divide-y">
          {rows.map((r) => (
            <div key={r.id} className="flex items-center gap-2 px-3 py-2">
              {editId === r.id ? (
                <>
                  <Input value={editName} onChange={(e) => setEditName(e.target.value)} className="h-8" />
                  <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => saveEdit(r.id)}><Check className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setEditId(null)}><X className="h-4 w-4" /></Button>
                </>
              ) : (
                <>
                  <span className="flex-1 text-sm">{r.name}</span>
                  {r.is_system && <Badge variant="outline" className="text-[10px]">System</Badge>}
                  <Switch checked={r.is_active} onCheckedChange={() => toggle(r)} />
                  <Button size="icon" variant="ghost" className="h-7 w-7" disabled={r.is_locked} onClick={() => { setEditId(r.id); setEditName(r.name); }}><Edit className="h-3.5 w-3.5" /></Button>
                  <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" disabled={r.is_system} onClick={() => remove(r)}><Trash2 className="h-3.5 w-3.5" /></Button>
                </>
              )}
            </div>
          ))}
          {rows.length === 0 && <div className="p-4 text-center text-xs text-muted-foreground">No relationships yet.</div>}
        </div>
        {dialog}
      </CardContent>
    </Card>
  );
}
