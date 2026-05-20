import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Plus, X, Power } from "lucide-react";
import { SystemFlagBadges, isProtectedDelete } from "./SystemFlags";
import { useDeleteConfirm } from "@/hooks/useDeleteConfirm";

interface Preset {
  id: string;
  work_type: string;
  amount: number;
  is_active: boolean;
  sort_order: number;
  is_system?: boolean;
  is_locked?: boolean;
}

const WORK_TYPES = [
  { key: "part_time", label: "Part Time" },
  { key: "full_time", label: "Full Time" },
  { key: "live_in", label: "Live In" },
  { key: "live_out", label: "Live Out" },
];

export default function SalaryPresetsManager() {
  const [presets, setPresets] = useState<Preset[]>([]);
  const [newAmount, setNewAmount] = useState<Record<string, string>>({});
  const { toast } = useToast();
  const { confirmDelete, dialog: deleteDialog } = useDeleteConfirm();

  const fetchAll = async () => {
    const { data } = await (supabase.from as any)("salary_presets")
      .select("*")
      .order("amount", { ascending: true });
    setPresets((data as Preset[]) || []);
  };

  useEffect(() => { fetchAll(); }, []);

  const handleAdd = async (workType: string) => {
    const raw = newAmount[workType] || "";
    const amount = parseInt(raw.replace(/[^0-9]/g, ""), 10);
    if (isNaN(amount) || amount <= 0) {
      toast({ title: "Invalid amount", variant: "destructive" });
      return;
    }
    const { error } = await (supabase.from as any)("salary_presets").insert({
      work_type: workType, amount, sort_order: amount, is_active: true,
    });
    if (error) {
      toast({ title: error.code === "23505" ? "Already exists" : "Error", description: error.message, variant: "destructive" });
      return;
    }
    setNewAmount((p) => ({ ...p, [workType]: "" }));
    fetchAll();
  };

  const toggle = async (p: Preset) => {
    await (supabase.from as any)("salary_presets").update({ is_active: !p.is_active }).eq("id", p.id);
    fetchAll();
  };

  const remove = async (p: Preset) => {
    if (isProtectedDelete(p)) {
      toast({ title: "Core preset", description: "System salary presets cannot be deleted. You can disable instead.", variant: "destructive" });
      return;
    }
    if (!(await confirmDelete({ entityName: `₹${p.amount}`, entityType: "salary preset", isPermanent: true }))) return;
    const { error } = await (supabase.from as any)("salary_presets").delete().eq("id", p.id);
    if (error) toast({ title: "Cannot delete", description: error.message, variant: "destructive" });
    fetchAll();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">💰 Salary Presets</CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="part_time">
          <TabsList>
            {WORK_TYPES.map((w) => (
              <TabsTrigger key={w.key} value={w.key}>{w.label}</TabsTrigger>
            ))}
          </TabsList>
          {WORK_TYPES.map((w) => {
            const list = presets.filter((p) => p.work_type === w.key);
            return (
              <TabsContent key={w.key} value={w.key} className="space-y-3">
                <div className="flex gap-2">
                  <Input
                    type="number"
                    placeholder="Add new amount (e.g. 6500)"
                    value={newAmount[w.key] || ""}
                    onChange={(e) => setNewAmount((p) => ({ ...p, [w.key]: e.target.value }))}
                    onKeyDown={(e) => e.key === "Enter" && handleAdd(w.key)}
                  />
                  <Button size="sm" onClick={() => handleAdd(w.key)}>
                    <Plus className="h-4 w-4 mr-1" /> Add
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {list.length === 0 && (
                    <p className="text-xs text-muted-foreground">No presets yet.</p>
                  )}
                  {list.map((p) => (
                    <Badge key={p.id} variant={p.is_active ? "default" : "outline"} className="gap-1.5 px-2 py-1">
                      ₹{p.amount.toLocaleString()}
                      <SystemFlagBadges row={p} />
                      <button onClick={() => toggle(p)} className="ml-1 hover:text-primary-foreground/70" title={p.is_active ? "Disable" : "Enable"}>
                        <Power className="h-3 w-3" />
                      </button>
                      {!isProtectedDelete(p) && (
                        <button onClick={() => remove(p)} className="hover:text-destructive" title="Delete">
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
