import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Plus, IndianRupee, Loader2, Trash2, Check, X, Upload, Eye } from "lucide-react";
import { useDeleteConfirm } from "@/hooks/useDeleteConfirm";

interface Payment {
  id: string;
  contract_id: string;
  amount: number;
  payment_mode: string;
  transaction_id: string | null;
  screenshot_url: string | null;
  note: string | null;
  created_at: string;
}

interface Props {
  contractId: string;
  totalFee: number;
}

const MODES = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "bank", label: "Bank Transfer" },
  { value: "cheque", label: "Cheque" },
  { value: "other", label: "Other" },
];

export default function ContractPayments({ contractId, totalFee }: Props) {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const { toast } = useToast();
  const { confirmDelete, dialog: deleteDialog } = useDeleteConfirm();

  const fetch = async () => {
    const { data } = await supabase
      .from("contract_payments")
      .select("*")
      .eq("contract_id", contractId)
      .order("created_at", { ascending: false });
    setPayments((data as any[]) || []);
    setLoading(false);
  };

  useEffect(() => { fetch(); }, [contractId]);

  const totalPaid = payments.reduce((s, p) => s + p.amount, 0);
  const remaining = totalFee - totalPaid;
  const status = totalPaid === 0 ? "unpaid" : totalPaid >= totalFee ? "paid" : "partial";

  const u = (k: string, v: any) => setForm(p => ({ ...p, [k]: v }));

  const uploadScreenshot = async (file: File) => {
    setUploading(true);
    const path = `contracts/pay_${Date.now()}_${file.name}`;
    const { error } = await supabase.storage.from("maid-documents").upload(path, file);
    if (error) {
      toast({ title: "Upload failed", description: error.message, variant: "destructive" });
      setUploading(false);
      return;
    }
    const { data } = supabase.storage.from("maid-documents").getPublicUrl(path);
    u("screenshot_url", data.publicUrl);
    toast({ title: "Screenshot uploaded ✅" });
    setUploading(false);
  };

  const save = async () => {
    if (!form.amount || parseInt(form.amount) <= 0) {
      toast({ title: "Amount is required", variant: "destructive" });
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("contract_payments").insert({
      contract_id: contractId,
      amount: parseInt(form.amount),
      payment_mode: form.payment_mode || "cash",
      transaction_id: form.transaction_id || null,
      screenshot_url: form.screenshot_url || null,
      note: form.note || null,
    });
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
      setSaving(false);
      return;
    }
    toast({ title: "Payment added ✅" });
    setForm({});
    setShowAdd(false);
    setSaving(false);
    fetch();
  };

  const remove = async (id: string) => {
    await supabase.from("contract_payments").delete().eq("id", id);
    toast({ title: "Payment removed" });
    fetch();
  };

  if (loading) return <div className="flex justify-center py-2"><Loader2 className="h-4 w-4 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-2 rounded-md border p-3">
      {/* Summary */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold text-foreground flex items-center gap-1">
            <IndianRupee className="h-3.5 w-3.5 text-primary" /> Payment Ledger
          </p>
          <div className="flex items-center gap-3 mt-0.5">
            <span className="text-[10px] text-muted-foreground">Total: ₹{totalFee.toLocaleString()}</span>
            <span className="text-[10px] text-green-600 font-medium">Paid: ₹{totalPaid.toLocaleString()}</span>
            {remaining > 0 && <span className="text-[10px] text-destructive font-medium">Due: ₹{remaining.toLocaleString()}</span>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge className={`text-[9px] ${
            status === "paid" ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" :
            status === "partial" ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400" :
            "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
          }`}>
            {status === "paid" ? "✅ Paid" : status === "partial" ? "⏳ Partial" : "❌ Unpaid"}
          </Badge>
          <Button size="sm" variant="outline" className="h-6 text-[10px] px-2" onClick={() => { setShowAdd(true); setForm({}); }}>
            <Plus className="mr-1 h-3 w-3" /> Add Payment
          </Button>
        </div>
      </div>

      {/* Add Form */}
      {showAdd && (
        <div className="border border-dashed border-primary/40 rounded-md p-3 space-y-2">
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-[10px]">Amount (₹) *</Label>
              <Input type="number" className="h-7 text-xs" value={form.amount || ""} onChange={e => u("amount", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-[10px]">Mode</Label>
              <Select value={form.payment_mode || "cash"} onValueChange={v => u("payment_mode", v)}>
                <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {MODES.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-[10px]">Transaction ID</Label>
              <Input className="h-7 text-xs" value={form.transaction_id || ""} onChange={e => u("transaction_id", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-[10px]">Note</Label>
              <Input className="h-7 text-xs" value={form.note || ""} onChange={e => u("note", e.target.value)} placeholder="e.g. Advance" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <label className="cursor-pointer text-[10px] text-primary hover:underline flex items-center gap-1">
              <Upload className="h-3 w-3" />
              {uploading ? "Uploading..." : form.screenshot_url ? "✅ Uploaded" : "Upload Screenshot"}
              <input type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && uploadScreenshot(e.target.files[0])} />
            </label>
          </div>
          <div className="flex gap-2">
            <Button size="sm" className="h-6 text-[10px] px-3" onClick={save} disabled={saving}>
              <Check className="mr-1 h-3 w-3" /> {saving ? "Saving..." : "Save"}
            </Button>
            <Button size="sm" variant="ghost" className="h-6 text-[10px] px-3" onClick={() => setShowAdd(false)}>
              <X className="mr-1 h-3 w-3" /> Cancel
            </Button>
          </div>
        </div>
      )}

      {/* Payment History */}
      {payments.length === 0 && !showAdd && (
        <p className="text-[10px] text-muted-foreground text-center py-2">No payments recorded yet</p>
      )}

      {payments.map(p => (
        <div key={p.id} className="flex items-center justify-between rounded border p-2">
          <div className="flex items-center gap-2">
            <IndianRupee className="h-3.5 w-3.5 text-green-600 shrink-0" />
            <div>
              <p className="text-xs font-medium text-foreground">₹{p.amount.toLocaleString()}</p>
              <p className="text-[10px] text-muted-foreground">
                {MODES.find(m => m.value === p.payment_mode)?.label || p.payment_mode}
                {p.transaction_id && ` · ${p.transaction_id}`}
                {` · ${new Date(p.created_at).toLocaleDateString()}`}
              </p>
              {p.note && <p className="text-[10px] text-muted-foreground">{p.note}</p>}
            </div>
          </div>
          <div className="flex items-center gap-1">
            {p.screenshot_url && (
              <a href={p.screenshot_url} target="_blank" rel="noreferrer">
                <Button variant="ghost" size="sm" className="h-6 w-6 p-0"><Eye className="h-3 w-3" /></Button>
              </a>
            )}
            <Button variant="ghost" size="sm" className="h-6 w-6 p-0 text-destructive" onClick={async () => {
              if (await confirmDelete({ entityName: `₹${p.amount.toLocaleString()}`, entityType: "payment", isPermanent: true })) remove(p.id);
            }}>
              <Trash2 className="h-3 w-3" />
            </Button>
          </div>
        </div>
      ))}
      {deleteDialog}
    </div>
  );
}
