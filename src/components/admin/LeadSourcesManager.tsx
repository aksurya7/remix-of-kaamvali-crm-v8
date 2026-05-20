import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Plus, X, Power } from "lucide-react";
import { SystemFlagBadges, isProtectedDelete } from "./SystemFlags";
import { useDeleteConfirm } from "@/hooks/useDeleteConfirm";

interface Source {
  id: string;
  name: string;
  category: string;
  is_active: boolean;
  sort_order: number;
  is_system?: boolean;
  is_locked?: boolean;
  is_default?: boolean;
}

const CATEGORIES = [
  { key: "maid", label: "Maid Sources" },
  { key: "client", label: "Client Sources" },
  { key: "both", label: "Shared" },
];

export default function LeadSourcesManager() {
  const [sources, setSources] = useState<Source[]>([]);
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("maid");
  const { toast } = useToast();
  const { confirmDelete, dialog: deleteDialog } = useDeleteConfirm();

  const fetchAll = async () => {
    const { data } = await (supabase.from as any)("lead_sources")
      .select("*")
      .order("sort_order", { ascending: true });
    setSources((data as Source[]) || []);
  };

  useEffect(() => { fetchAll(); }, []);

  const handleAdd = async () => {
    const name = newName.trim();
    if (!name) {
      toast({ title: "Enter a name", variant: "destructive" });
      return;
    }
    const maxSort = Math.max(0, ...sources.map((s) => s.sort_order)) + 1;
    const { error } = await (supabase.from as any)("lead_sources").insert({
      name, category: newCategory, sort_order: maxSort, is_active: true,
    });
    if (error) {
      toast({
        title: error.code === "23505" ? "Already exists" : "Error",
        description: error.message, variant: "destructive",
      });
      return;
    }
    setNewName("");
    fetchAll();
  };

  const toggle = async (s: Source) => {
    await (supabase.from as any)("lead_sources").update({ is_active: !s.is_active }).eq("id", s.id);
    fetchAll();
  };

  const remove = async (s: Source) => {
    if (isProtectedDelete(s)) {
      toast({ title: "Core value", description: "System lead sources cannot be deleted. You can disable instead.", variant: "destructive" });
      return;
    }
    if (!(await confirmDelete({ entityName: s.name, entityType: "lead source", isPermanent: true }))) return;
    const { error } = await (supabase.from as any)("lead_sources").delete().eq("id", s.id);
    if (error) toast({ title: "Cannot delete", description: error.message, variant: "destructive" });
    fetchAll();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">🎯 Lead Sources</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <Input
            placeholder="Source name (e.g. JustDial)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAdd()}
            className="flex-1"
          />
          <Select value={newCategory} onValueChange={setNewCategory}>
            <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="maid">Maid</SelectItem>
              <SelectItem value="client">Client</SelectItem>
              <SelectItem value="both">Both</SelectItem>
            </SelectContent>
          </Select>
          <Button size="sm" onClick={handleAdd}>
            <Plus className="h-4 w-4 mr-1" /> Add
          </Button>
        </div>

        <Tabs defaultValue="maid">
          <TabsList>
            {CATEGORIES.map((c) => (
              <TabsTrigger key={c.key} value={c.key}>{c.label}</TabsTrigger>
            ))}
          </TabsList>
          {CATEGORIES.map((c) => {
            const list = sources.filter((s) => s.category === c.key);
            return (
              <TabsContent key={c.key} value={c.key}>
                <div className="flex flex-wrap gap-2">
                  {list.length === 0 && (
                    <p className="text-xs text-muted-foreground">No sources in this category.</p>
                  )}
                  {list.map((s) => (
                    <Badge
                      key={s.id}
                      variant={s.is_active ? "default" : "outline"}
                      className="gap-1.5 px-2 py-1"
                    >
                      {s.name}
                      <SystemFlagBadges row={s} />
                      <button onClick={() => toggle(s)} title={s.is_active ? "Disable" : "Enable"}>
                        <Power className="h-3 w-3" />
                      </button>
                      {!isProtectedDelete(s) && (
                        <button onClick={() => remove(s)} className="hover:text-destructive" title="Delete">
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </Badge>
                  ))}
                </div>
              </TabsContent>
            );
          })}
        </Tabs>
      </CardContent>
      {deleteDialog}
    </Card>
  );
}
