import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, IndianRupee, Loader2, Trash2, Check, X } from "lucide-react";
import { useDeleteConfirm } from "@/hooks/useDeleteConfirm";

interface RevenueEntry {
  id: string;
  entity_type: string;
  entity_id: string;
  amount: number;
  payment_date: string;
  payment_type: string;
  notes: string | null;
  created_by: string;
  created_at: string;
}

interface Props {
  entityType: "client" | "maid";
  entityId: string;
}

const PAYMENT_TYPES = [
  { value: "contract_fee", label: "Contract Fee" },
  { value: "placement_fee", label: "Placement Fee" },
  { value: "referral", label: "Referral" },
  { value: "other", label: "Other" },
];

export default function RevenueTracker({ entityType, entityId }: Props) {
  const [entries, setEntries] = useState<RevenueEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState<Record<string, any>>({});
  const { toast } = useToast();
  const { confirmDelete, dialog: deleteDialog } = useDeleteConfirm();

  const isAdmin = localStorage.getItem("user_role") === "admin";

  const fetchEntries = async () => {
    const { data } = await supabase
      .from("revenue_entries")
      .select("*")
      .eq("entity_type", entityType)
      .eq("entity_id", entityId)
      .order("payment_date", { ascending: false });
    if (data) setEntries(data as any[]);
    setLoading(false);
  };

  useEffect(() => { fetchEntries(); }, [entityId]);

  if (!isAdmin) return null;

  const u = (k: string, v: any) => setForm((p) => ({ ...p, [k]: v }));

  const totalRevenue = entries.reduce((sum, e) => sum + e.amount, 0);

  const saveEntry = async () => {
    const { error } = await supabase.from("revenue_entries").insert({
      entity_type: entityType,
      entity_id: entityId,
      amount: parseInt(form.amount) || 0,
      payment_date: form.payment_date || new Date().toISOString().split("T")[0],
      payment_type: form.payment_type || "other",
      notes: form.notes || null,
    });
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Revenue Entry Added ✅" });
    setForm({});
    setShowAdd(false);
    fetchEntries();
  };

  const deleteEntry = async (id: string) => {
    await supabase.from("revenue_entries").delete().eq("id", id);
    toast({ title: "Entry Removed" });
    fetchEntries();
  };

  if (loading) return <div className="flex justify-center py-4"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold text-foreground">Revenue</p>
          <p className="text-xs text-muted-foreground">Total: ₹{totalRevenue.toLocaleString()}</p>
        </div>
        <Button size="sm" variant="outline" onClick={() => { setShowAdd(true); setForm({}); }}>
          <Plus className="mr-1 h-3 w-3" /> Add
        </Button>
      </div>

      {showAdd && (
        <Card className="border-dashed border-primary/50">
          <CardContent className="p-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">Amount (₹)</Label>
                <Input type="number" className="h-8 text-xs" value={form.amount || ""} onChange={(e) => u("amount", e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Payment Date</Label>
                <Input type="date" className="h-8 text-xs" value={form.payment_date || ""} onChange={(e) => u("payment_date", e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Payment Type</Label>
                <Select value={form.payment_type || ""} onValueChange={(v) => u("payment_type", v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    {PAYMENT_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Notes</Label>
                <Input className="h-8 text-xs" value={form.notes || ""} onChange={(e) => u("notes", e.target.value)} />
              </div>
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={saveEntry}><Check className="mr-1 h-3 w-3" /> Save</Button>
              <Button size="sm" variant="ghost" onClick={() => setShowAdd(false)}><X className="mr-1 h-3 w-3" /> Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {entries.length === 0 && !showAdd && (
        <p className="text-xs text-muted-foreground text-center py-4">No revenue entries yet</p>
      )}

      {entries.map((entry) => (
        <div key={entry.id} className="flex items-center justify-between rounded-md border p-2">
          <div className="flex items-center gap-3">
            <IndianRupee className="h-4 w-4 text-green-600" />
            <div>
              <p className="text-sm font-medium text-foreground">₹{entry.amount.toLocaleString()}</p>
              <p className="text-[10px] text-muted-foreground">
                {PAYMENT_TYPES.find((t) => t.value === entry.payment_type)?.label || entry.payment_type} · {new Date(entry.payment_date).toLocaleDateString()}
              </p>
              {entry.notes && <p className="text-[10px] text-muted-foreground">{entry.notes}</p>}
            </div>
          </div>
          <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive" onClick={async () => {
            if (await confirmDelete({ entityName: `₹${entry.amount.toLocaleString()}`, entityType: "revenue entry", isPermanent: true })) deleteEntry(entry.id);
          }}>
            <Trash2 className="h-3 w-3" />
          </Button>
        </div>
      ))}
      {deleteDialog}
    </div>
  );
}
