import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { createContract, updateContractStatus } from "@/lib/contractService";

interface Props {
  open: boolean;
  onClose: () => void;
  contract: any;
  onCreated: () => void;
}

export default function RenewContractDialog({ open, onClose, contract, onCreated }: Props) {
  const { toast } = useToast();
  const today = new Date().toISOString().split("T")[0];
  const [renewType, setRenewType] = useState<"extend" | "replace">("extend");
  const [months, setMonths] = useState(contract.contract_duration_months || 12);
  const [startDate, setStartDate] = useState(contract.end_date || today);
  const [endDate, setEndDate] = useState("");
  const [newMaidId, setNewMaidId] = useState("");
  const [maids, setMaids] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (startDate && months > 0) {
      const d = new Date(startDate);
      d.setMonth(d.getMonth() + months);
      setEndDate(d.toISOString().split("T")[0]);
    }
  }, [startDate, months]);

  useEffect(() => {
    if (renewType === "replace" && open) {
      supabase.from("maids").select("id, name, maid_id").eq("status", "active").is("deleted_at", null).limit(200)
        .then(({ data }) => setMaids(data || []));
    }
  }, [renewType, open]);

  const save = async () => {
    const maidId = renewType === "extend" ? contract.maid_id : newMaidId;
    if (!maidId) { toast({ title: "Select a maid", variant: "destructive" }); return; }

    setSaving(true);
    // Mark old contract as replaced/completed so the unique-active-per-requirement rule allows the new one.
    if (contract.status === "active") {
      await updateContractStatus(contract.id, renewType === "replace" ? "replaced" : "completed");
    }
    const result = await createContract({
      client_id: contract.client_id,
      maid_id: maidId,
      requirement_id: contract.requirement_id,
      renewal_of: contract.id,
      contract_duration_months: months,
      start_date: startDate,
      end_date: endDate || null,
      trial_days: contract.trial_days || 2,
      trial_completed: true,
      fee_type: contract.fee_type,
      total_fee: contract.total_fee || 0,
      replacements_allowed: contract.replacements_allowed || 3,
      custom_terms: contract.custom_terms,
      template_type: contract.template_type || "custom",
    });

    setSaving(false);
    if (!result.ok) { toast({ title: "Error", description: result.error, variant: "destructive" }); return; }
    toast({ title: "Contract renewed ✅" });
    onCreated();
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle className="text-sm">🔄 Renew Contract</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <RadioGroup value={renewType} onValueChange={(v: any) => setRenewType(v)} className="flex gap-4">
            <div className="flex items-center gap-2">
              <RadioGroupItem value="extend" id="extend" />
              <Label htmlFor="extend" className="text-xs">Extend same maid</Label>
            </div>
            <div className="flex items-center gap-2">
              <RadioGroupItem value="replace" id="replace" />
              <Label htmlFor="replace" className="text-xs">Replace with new maid</Label>
            </div>
          </RadioGroup>

          {renewType === "replace" && (
            <div className="space-y-1">
              <Label className="text-xs">New Maid</Label>
              <Select value={newMaidId} onValueChange={setNewMaidId}>
                <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select maid..." /></SelectTrigger>
                <SelectContent>
                  {maids.map(m => (
                    <SelectItem key={m.id} value={m.id}>{m.name} {m.maid_id ? `(${m.maid_id})` : ""}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Duration (months)</Label>
              <Input type="number" min={1} className="h-8 text-xs" value={months} onChange={e => setMonths(parseInt(e.target.value) || 1)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Start Date</Label>
              <Input type="date" className="h-8 text-xs" value={startDate} onChange={e => setStartDate(e.target.value)} />
            </div>
          </div>

          {endDate && (
            <p className="text-xs text-muted-foreground">End date: {new Date(endDate).toLocaleDateString("en-IN")}</p>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={save} disabled={saving}>{saving ? "Renewing..." : "Renew Contract"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
