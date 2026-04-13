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
import { CONTRACT_TEMPLATES } from "@/data/contractTemplates";

interface Props {
  open: boolean;
  onClose: () => void;
  clientId: string;
  maidId: string;
  requirementId?: string | null;
  shareId?: string | null;
  onCreated?: () => void;
}

export default function CreateContractDialog({ open, onClose, clientId, maidId, requirementId, shareId, onCreated }: Props) {
  const { toast } = useToast();
  const { labelMap } = useServiceCategories();
  const today = new Date().toISOString().split("T")[0];

  const [requirements, setRequirements] = useState<any[]>([]);
  const [selectedReqId, setSelectedReqId] = useState(requirementId || "");

  const [selectedTemplate, setSelectedTemplate] = useState("custom");

  const getTemplate = (key: string) => CONTRACT_TEMPLATES.find(t => t.key === key) || CONTRACT_TEMPLATES[3];

  const [form, setForm] = useState(() => {
    const tpl = getTemplate("custom");
    return {
      trial_days: tpl.defaults.trial_days,
      trial_completed: false,
      advance_taken: false,
      advance_amount: 0,
      advance_reason: "",
      fee_type: tpl.defaults.fee_type,
      total_fee: 0,
      fee_received: false,
      duration_mode: "months" as "months" | "custom",
      contract_duration_months: tpl.defaults.contract_duration_months,
      custom_duration: "",
      start_date: today,
      end_date: "",
      replacements_allowed: tpl.defaults.replacements_allowed,
      custom_terms: tpl.terms,
      notes: "",
      payment_mode: "",
      transaction_id: "",
    };
  });

  const applyTemplate = (key: string) => {
    setSelectedTemplate(key);
    const tpl = getTemplate(key);
    setForm(prev => ({
      ...prev,
      trial_days: tpl.defaults.trial_days,
      contract_duration_months: tpl.defaults.contract_duration_months,
      replacements_allowed: tpl.defaults.replacements_allowed,
      fee_type: tpl.defaults.fee_type,
      custom_terms: tpl.terms,
    }));
  };
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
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

  // Auto-calculate end_date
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
      notes: form.notes || null,
      payment_mode: form.payment_mode || null,
      transaction_id: form.transaction_id || null,
      template_type: selectedTemplate,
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

        <div className="space-y-4">
          {/* Requirement Selection */}
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Requirement *</Label>
            {requirements.length === 0 ? (
              <p className="text-xs text-destructive">No requirements found for this client.</p>
            ) : (
              <Select value={selectedReqId} onValueChange={setSelectedReqId}>
                <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select requirement..." /></SelectTrigger>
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

          {/* Template Selection */}
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Contract Template</Label>
            <div className="flex gap-2 flex-wrap">
              {CONTRACT_TEMPLATES.map(t => (
                <Button key={t.key} type="button" size="sm" variant={selectedTemplate === t.key ? "default" : "outline"}
                  className="text-xs h-7" onClick={() => applyTemplate(t.key)}>
                  {t.label}
                </Button>
              ))}
            </div>
          </div>

          {/* Trial */}
          <div className="rounded-md border p-3 space-y-2">
            <p className="text-xs font-semibold text-primary">🧪 Trial</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Trial Days</Label>
                <Input type="number" min={0} className="h-8 text-xs" value={form.trial_days} onChange={e => onChange("trial_days", parseInt(e.target.value) || 0)} />
              </div>
              <div className="flex items-center gap-2 pt-4">
                <Switch checked={form.trial_completed} onCheckedChange={v => onChange("trial_completed", v)} />
                <Label className="text-xs">Trial Completed</Label>
              </div>
            </div>
            {!form.trial_completed && (
              <p className="text-xs text-muted-foreground">⚠️ Complete trial to unlock payment & contract fields.</p>
            )}
          </div>

          {/* Payment & Contract — only if trial completed */}
          {form.trial_completed && (
            <>
              {/* Advance */}
              <div className="rounded-md border p-3 space-y-2">
                <div className="flex items-center gap-2">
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

              {/* Payment */}
              <div className="rounded-md border p-3 space-y-2">
                <p className="text-xs font-semibold text-primary">💰 Payment</p>
                <div className="grid grid-cols-2 gap-3">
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
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Payment Mode</Label>
                    <Select value={form.payment_mode} onValueChange={v => onChange("payment_mode", v)}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select..." /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="upi">UPI</SelectItem>
                        <SelectItem value="cash">Cash</SelectItem>
                        <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                        <SelectItem value="cheque">Cheque</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Transaction ID</Label>
                    <Input className="h-8 text-xs" placeholder="Reference..." value={form.transaction_id} onChange={e => onChange("transaction_id", e.target.value)} />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Switch checked={form.fee_received} onCheckedChange={v => onChange("fee_received", v)} />
                  <Label className="text-xs">Fee Received</Label>
                </div>
              </div>

              {/* Duration */}
              <div className="rounded-md border p-3 space-y-2">
                <p className="text-xs font-semibold text-primary">📅 Contract Terms</p>
                <div className="space-y-2">
                  <Label className="text-xs">Duration Type</Label>
                  <div className="flex gap-2">
                    <Button type="button" size="sm" variant={form.duration_mode === "months" ? "default" : "outline"} className="text-xs h-7"
                      onClick={() => onChange("duration_mode", "months")}>Months</Button>
                    <Button type="button" size="sm" variant={form.duration_mode === "custom" ? "default" : "outline"} className="text-xs h-7"
                      onClick={() => onChange("duration_mode", "custom")}>Custom Days</Button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {form.duration_mode === "months" ? (
                    <div className="space-y-1">
                      <Label className="text-xs">Duration (months)</Label>
                      <Input type="number" min={1} className="h-8 text-xs" value={form.contract_duration_months} onChange={e => onChange("contract_duration_months", parseInt(e.target.value) || 1)} />
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <Label className="text-xs">Custom Days</Label>
                      <Input type="number" min={1} className="h-8 text-xs" placeholder="e.g. 45" value={form.custom_duration} onChange={e => onChange("custom_duration", e.target.value)} />
                    </div>
                  )}
                  <div className="space-y-1">
                    <Label className="text-xs">Replacements Allowed</Label>
                    <Input type="number" min={0} className="h-8 text-xs" value={form.replacements_allowed} onChange={e => onChange("replacements_allowed", parseInt(e.target.value) || 0)} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Start Date</Label>
                    <Input type="date" className="h-8 text-xs" value={form.start_date} onChange={e => onChange("start_date", e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">End Date (auto)</Label>
                    <Input type="date" className="h-8 text-xs" value={form.end_date} readOnly />
                  </div>
                </div>
              </div>

              {/* Custom Terms */}
              <div className="space-y-1">
                <Label className="text-xs">Custom Terms / Deal Notes</Label>
                <Textarea className="text-xs" rows={3} placeholder="Any special deal terms..." value={form.custom_terms} onChange={e => onChange("custom_terms", e.target.value)} />
              </div>
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={save} disabled={saving || !selectedReqId}>
            {saving ? "Creating..." : "Create Contract"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
