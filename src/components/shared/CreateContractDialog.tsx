import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { logActivity } from "@/lib/activityLogger";
import { useServiceCategories } from "@/hooks/useServiceCategories";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  onClose: () => void;
  clientId: string;
  maidId: string;
  requirementId?: string | null;
  shareId?: string | null;
  onCreated?: () => void;
}

const STEPS = ["Requirement", "Trial", "Payment", "Final Deal", "Contract Terms"];

export default function CreateContractDialog({ open, onClose, clientId, maidId, requirementId, shareId, onCreated }: Props) {
  const { toast } = useToast();
  const { labelMap } = useServiceCategories();
  const today = new Date().toISOString().split("T")[0];

  const [step, setStep] = useState(0);
  const [requirements, setRequirements] = useState<any[]>([]);
  const [selectedReqId, setSelectedReqId] = useState(requirementId || "");

  const [form, setForm] = useState({
    trial_days: 2,
    trial_completed: false,
    advance_taken: false,
    advance_amount: 0,
    advance_reason: "",
    fee_type: "salary_based",
    total_fee: 0,
    fee_received: false,
    duration_mode: "months" as "months" | "custom",
    contract_duration_months: 12,
    custom_duration: "",
    start_date: today,
    end_date: "",
    replacements_allowed: 3,
    custom_terms: "",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) { setStep(0); return; }
    const fetchReqs = async () => {
      const { data } = await supabase
        .from("client_requirements")
        .select("id, service_type, work_type, status")
        .eq("client_id", clientId)
        .order("created_at", { ascending: false });
      setRequirements(data || []);
      if (requirementId) setSelectedReqId(requirementId);
      else if (data && data.length === 1) setSelectedReqId(data[0].id);
    };
    fetchReqs();
  }, [open, clientId, requirementId]);

  // Calculate end_date
  useEffect(() => {
    if (form.duration_mode === "months" && form.start_date && form.contract_duration_months > 0) {
      const d = new Date(form.start_date);
      d.setMonth(d.getMonth() + form.contract_duration_months);
      setForm(prev => ({ ...prev, end_date: d.toISOString().split("T")[0] }));
    } else if (form.duration_mode === "custom" && form.start_date && form.custom_duration) {
      const days = parseInt(form.custom_duration);
      if (days > 0) {
        const d = new Date(form.start_date);
        d.setDate(d.getDate() + days);
        setForm(prev => ({ ...prev, end_date: d.toISOString().split("T")[0] }));
      }
    }
  }, [form.start_date, form.contract_duration_months, form.custom_duration, form.duration_mode]);

  const onChange = (k: string, v: any) => setForm(prev => ({ ...prev, [k]: v }));

  const canNext = () => {
    if (step === 0) return !!selectedReqId;
    if (step === 1) return true; // trial is optional
    return true;
  };

  // Step 1 blocks step 2+ if trial not completed
  const maxStep = form.trial_completed ? 4 : 1;

  const next = () => {
    if (step < Math.min(4, maxStep)) setStep(step + 1);
  };
  const prev = () => { if (step > 0) setStep(step - 1); };

  const save = async () => {
    if (!selectedReqId) {
      toast({ title: "Please select a requirement", variant: "destructive" });
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("contracts").insert({
      client_id: clientId,
      maid_id: maidId,
      requirement_id: selectedReqId,
      share_id: shareId || null,
      contract_duration_months: form.duration_mode === "months" ? form.contract_duration_months : null,
      custom_duration: form.duration_mode === "custom" ? form.custom_duration : null,
      start_date: form.start_date,
      end_date: form.end_date || null,
      trial_days: form.trial_days,
      trial_completed: form.trial_completed,
      fee_type: form.fee_type,
      total_fee: form.total_fee,
      fee_received: form.fee_received,
      advance_taken: form.advance_taken,
      advance_amount: form.advance_taken ? form.advance_amount : 0,
      advance_reason: form.advance_taken ? form.advance_reason : null,
      replacements_allowed: form.replacements_allowed,
      custom_terms: form.custom_terms || null,
      status: "active",
    } as any);

    setSaving(false);
    if (error) {
      toast({ title: "Error creating contract", description: error.message, variant: "destructive" });
      return;
    }
    logActivity("client_edited", "Contract created", "client", clientId, { maid_id: maidId, requirement_id: selectedReqId });
    toast({ title: "Contract created ✅" });
    onCreated?.();
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-sm">📄 Create Contract</DialogTitle>
        </DialogHeader>

        {/* Step Indicator */}
        <div className="flex items-center gap-1 mb-2">
          {STEPS.map((s, i) => (
            <div key={i} className="flex items-center gap-1">
              <div className={cn(
                "w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold border",
                i === step ? "bg-primary text-primary-foreground border-primary" :
                i < step ? "bg-primary/20 text-primary border-primary/30" :
                i > maxStep ? "bg-muted text-muted-foreground border-border opacity-40" :
                "bg-muted text-muted-foreground border-border"
              )}>
                {i + 1}
              </div>
              {i < STEPS.length - 1 && <div className={cn("w-4 h-px", i < step ? "bg-primary/40" : "bg-border")} />}
            </div>
          ))}
        </div>
        <p className="text-xs font-semibold text-primary mb-2">{STEPS[step]}</p>

        {/* STEP 0: Requirement */}
        {step === 0 && (
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Select Requirement *</Label>
              {requirements.length === 0 ? (
                <p className="text-xs text-destructive">No requirements found.</p>
              ) : (
                <Select value={selectedReqId} onValueChange={setSelectedReqId}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select..." /></SelectTrigger>
                  <SelectContent>
                    {requirements.map(r => (
                      <SelectItem key={r.id} value={r.id}>
                        {labelMap[r.service_type] || r.service_type} • {r.work_type?.replace(/_/g, " ")} • {r.status}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
            <div className="rounded-md bg-muted p-3">
              <p className="text-xs text-muted-foreground">Maid will be auto-linked from the share pipeline.</p>
            </div>
          </div>
        )}

        {/* STEP 1: Trial */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="space-y-1">
              <Label className="text-xs">Trial Days</Label>
              <Input type="number" min={0} className="h-8 text-xs w-24" value={form.trial_days} onChange={e => onChange("trial_days", parseInt(e.target.value) || 0)} />
            </div>
            <div className="flex items-center gap-3">
              <Switch checked={form.trial_completed} onCheckedChange={v => onChange("trial_completed", v)} />
              <Label className="text-xs font-medium">Trial Completed</Label>
            </div>
            {!form.trial_completed && (
              <div className="rounded-md bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 p-3">
                <p className="text-xs text-yellow-700 dark:text-yellow-400">⚠️ Complete the trial to unlock payment & contract steps.</p>
              </div>
            )}
          </div>
        )}

        {/* STEP 2: Payment (Advance) */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Switch checked={form.advance_taken} onCheckedChange={v => onChange("advance_taken", v)} />
              <Label className="text-xs font-semibold">Advance Taken</Label>
            </div>
            {form.advance_taken && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Amount (₹)</Label>
                  <Input type="number" min={0} className="h-8 text-xs" value={form.advance_amount} onChange={e => onChange("advance_amount", parseInt(e.target.value) || 0)} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Reason</Label>
                  <Input className="h-8 text-xs" value={form.advance_reason} onChange={e => onChange("advance_reason", e.target.value)} />
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 3: Final Deal */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="space-y-1">
              <Label className="text-xs">Fee Type</Label>
              <Select value={form.fee_type} onValueChange={v => onChange("fee_type", v)}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="salary_based">Salary Based (1 month)</SelectItem>
                  <SelectItem value="fixed">Fixed</SelectItem>
                  <SelectItem value="custom">Custom</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Total Fee (₹)</Label>
              <Input type="number" min={0} className="h-8 text-xs" value={form.total_fee} onChange={e => onChange("total_fee", parseInt(e.target.value) || 0)} />
            </div>
            <div className="flex items-center gap-3">
              <Switch checked={form.fee_received} onCheckedChange={v => onChange("fee_received", v)} />
              <Label className="text-xs">Fee Received</Label>
            </div>
          </div>
        )}

        {/* STEP 4: Contract Terms */}
        {step === 4 && (
          <div className="space-y-4">
            {/* Duration mode toggle */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold">Duration Type</Label>
              <div className="flex gap-2">
                <Button size="sm" variant={form.duration_mode === "months" ? "default" : "outline"} className="text-xs h-7"
                  onClick={() => onChange("duration_mode", "months")}>Months</Button>
                <Button size="sm" variant={form.duration_mode === "custom" ? "default" : "outline"} className="text-xs h-7"
                  onClick={() => onChange("duration_mode", "custom")}>Custom Days</Button>
              </div>
            </div>

            {form.duration_mode === "months" ? (
              <div className="space-y-1">
                <Label className="text-xs">Duration (months)</Label>
                <Input type="number" min={1} className="h-8 text-xs w-24" value={form.contract_duration_months} onChange={e => onChange("contract_duration_months", parseInt(e.target.value) || 1)} />
              </div>
            ) : (
              <div className="space-y-1">
                <Label className="text-xs">Custom Days</Label>
                <Input type="number" min={1} className="h-8 text-xs w-24" placeholder="e.g. 45" value={form.custom_duration} onChange={e => onChange("custom_duration", e.target.value)} />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Start Date</Label>
                <Input type="date" className="h-8 text-xs" value={form.start_date} onChange={e => onChange("start_date", e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">End Date</Label>
                <Input type="date" className="h-8 text-xs" value={form.end_date} readOnly />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Replacements Allowed</Label>
              <Input type="number" min={0} className="h-8 text-xs w-24" value={form.replacements_allowed} onChange={e => onChange("replacements_allowed", parseInt(e.target.value) || 0)} />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Custom Terms / Deal Notes</Label>
              <Textarea className="text-xs" rows={2} placeholder="Any special deal terms..." value={form.custom_terms} onChange={e => onChange("custom_terms", e.target.value)} />
            </div>
          </div>
        )}

        <DialogFooter className="flex justify-between gap-2 pt-2">
          <div>
            {step > 0 && <Button variant="ghost" size="sm" onClick={prev}>← Back</Button>}
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
            {step < 4 && step < maxStep ? (
              <Button size="sm" onClick={next} disabled={!canNext()}>
                Next →
              </Button>
            ) : step === 4 ? (
              <Button size="sm" onClick={save} disabled={saving || !selectedReqId}>
                {saving ? "Creating..." : "Create Contract"}
              </Button>
            ) : null}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
