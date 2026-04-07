import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { SERVICE_LABELS, SERVICE_ICONS, ServiceType } from "@/types/maid";
import SmartSelect from "@/components/SmartSelect";
import ClientServiceSkills from "@/components/ClientServiceSkills";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { logActivity } from "@/lib/activityLogger";
import ChangeReasonDialog from "./ChangeReasonDialog";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import { IndianRupee, Calendar, FileText } from "lucide-react";

interface Props {
  client: any;
  open: boolean;
  onClose: () => void;
  onSaved: (updated: any) => void;
  pipelineStages: { id: string; name: string; category: string }[];
}

const LOST_REASONS = [
  "Unable to connect",
  "Budget issue",
  "Wrong number",
  "Found elsewhere",
  "Not interested anymore",
  "Location mismatch",
  "Timing mismatch",
  "Other",
];

export default function EditClientDialog({ client, open, onClose, onSaved, pipelineStages }: Props) {
  const [form, setForm] = useState<any>({ ...client });
  const [showReason, setShowReason] = useState(false);
  const [selectedServices, setSelectedServices] = useState<ServiceType[]>((client.services_needed || []) as ServiceType[]);
  const { toast } = useToast();

  useEffect(() => {
    setForm({ ...client });
    setSelectedServices((client.services_needed || []) as ServiceType[]);
  }, [client]);

  const u = (k: string, v: any) => setForm((p: any) => ({ ...p, [k]: v }));

  const getChanges = (): { field: string; old: string; new: string }[] => {
    const changes: { field: string; old: string; new: string }[] = [];
    const fields = ["client_name", "phone", "email", "location", "budget_min", "budget_max", "hours_needed", "timing", "bhk", "special_requirements", "status", "lead_type", "ready_to_pay", "contract_offer_amount", "lead_score", "score_note", "pipeline_stage", "lost_reason", "hold_reason", "enrolled_status", "contract_start_date", "contract_end_date", "payment_details", "payment_mode", "contract_document_url", "payment_screenshot_url", "pref_age_min", "pref_age_max", "pref_religion", "pref_caste", "pref_experience", "pref_experience_years"];
    fields.forEach((f) => {
      if (String(form[f] ?? "") !== String(client[f] ?? "")) {
        changes.push({ field: f, old: String(client[f] ?? ""), new: String(form[f] ?? "") });
      }
    });
    const oldSvcs = (client.services_needed || []).sort().join(",");
    const newSvcs = selectedServices.sort().join(",");
    if (oldSvcs !== newSvcs) {
      changes.push({ field: "services_needed", old: oldSvcs, new: newSvcs });
    }
    return changes;
  };

  const handleSave = () => {
    const changes = getChanges();
    if (changes.length === 0) { toast({ title: "No changes" }); return; }
    setShowReason(true);
  };

  const confirmSave = async (reason: string) => {
    const changes = getChanges();
    const { error } = await supabase.from("clients").update({
      client_name: form.client_name,
      phone: form.phone,
      email: form.email || null,
      location: form.location,
      services_needed: selectedServices,
      budget_min: parseInt(form.budget_min) || 0,
      budget_max: parseInt(form.budget_max) || 0,
      hours_needed: form.hours_needed,
      timing: form.timing || null,
      bhk: form.bhk || null,
      special_requirements: form.special_requirements || null,
      status: form.status,
      lead_type: form.lead_type || "unknown",
      ready_to_pay: form.ready_to_pay || false,
      contract_offer_amount: parseInt(form.contract_offer_amount) || 0,
      lead_score: parseInt(form.lead_score) || 0,
      score_note: form.score_note || null,
      pipeline_stage: form.pipeline_stage || "fresh",
      lost_reason: form.lost_reason || null,
      hold_reason: form.hold_reason || null,
      enrolled_status: form.enrolled_status || "not_enrolled",
      contract_start_date: form.contract_start_date || null,
      contract_end_date: form.contract_end_date || null,
      payment_details: form.payment_details || null,
      payment_mode: form.payment_mode || null,
      contract_document_url: form.contract_document_url || null,
      payment_screenshot_url: form.payment_screenshot_url || null,
      pref_age_min: parseInt(form.pref_age_min) || null,
      pref_age_max: parseInt(form.pref_age_max) || null,
      pref_religion: form.pref_religion || null,
      pref_caste: form.pref_caste || null,
      pref_locations: form.pref_locations || [],
      pref_experience: form.pref_experience || "any",
      pref_experience_years: parseInt(form.pref_experience_years) || null,
    } as any).eq("id", client.id);

    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }

    for (const c of changes) {
      await supabase.from("change_logs").insert({
        entity_type: "client",
        entity_id: client.id,
        field_name: c.field,
        old_value: c.old,
        new_value: c.new,
        changed_by: "Admin",
        reason,
      });
    }

    logActivity("client_edited", `Edited ${client.client_name}: ${changes.map((c) => c.field).join(", ")}`, "client", client.id);
    toast({ title: "Client Updated ✅" });
    setShowReason(false);
    onSaved({ ...client, ...form, services_needed: selectedServices });
    onClose();
  };

  const toggleService = (s: ServiceType) => {
    setSelectedServices((prev) => prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]);
  };

  const daysLeft = form.contract_end_date
    ? Math.max(0, Math.ceil((new Date(form.contract_end_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : null;

  const showLostReason = form.pipeline_stage === "Lost" || (pipelineStages.find(s => s.name === form.pipeline_stage)?.category === "closed" && form.pipeline_stage === "Lost");
  const showHoldReason = form.pipeline_stage === "On Hold";

  return (
    <>
      <Dialog open={open && !showReason} onOpenChange={(o) => { if (!o) onClose(); }}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Client — {client.client_name}</DialogTitle>
            <DialogDescription>Update client details, lead qualification, and contract info.</DialogDescription>
          </DialogHeader>

          {/* Basic Info */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Name *</Label>
              <Input value={form.client_name} onChange={(e) => u("client_name", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Phone *</Label>
              <Input value={form.phone} onChange={(e) => u("phone", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input type="email" value={form.email || ""} onChange={(e) => u("email", e.target.value)} placeholder="email@example.com" />
            </div>
            <div className="space-y-1.5">
              <Label>Location *</Label>
              <SmartSelect fieldName="location" value={form.location} onChange={(v) => u("location", v)} placeholder="Select area" />
            </div>
            <div className="space-y-1.5">
              <Label>Hours Needed</Label>
              <Select value={form.hours_needed} onValueChange={(v) => u("hours_needed", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["1","2","3","4","5","6","7","8","10","12","24"].map((h) => (
                    <SelectItem key={h} value={h}>{h === "24" ? "24 Hrs (Live-in)" : `${h} Hrs`}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Budget Min (₹)</Label>
              <Input type="number" value={form.budget_min || ""} onChange={(e) => u("budget_min", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Budget Max (₹)</Label>
              <Input type="number" value={form.budget_max || ""} onChange={(e) => u("budget_max", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Timing</Label>
              <Input value={form.timing || ""} onChange={(e) => u("timing", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>BHK</Label>
              <Input value={form.bhk || ""} onChange={(e) => u("bhk", e.target.value)} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Services Needed</Label>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(SERVICE_LABELS) as ServiceType[]).map((s) => (
                  <Badge key={s} variant={selectedServices.includes(s) ? "default" : "outline"} className="cursor-pointer" onClick={() => toggleService(s)}>
                    {SERVICE_ICONS[s]} {SERVICE_LABELS[s]}
                  </Badge>
                ))}
              </div>
            </div>
            {/* Service skills for client */}
            {selectedServices.length > 0 && (
              <div className="sm:col-span-2">
                <ClientServiceSkills
                  selectedServices={selectedServices}
                  skills={form.client_skills || {}}
                  onSkillsChange={(s) => u("client_skills", s)}
                />
              </div>
            )}
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Special Requirements</Label>
              <Textarea value={form.special_requirements || ""} onChange={(e) => u("special_requirements", e.target.value)} rows={2} />
            </div>
          </div>

          {/* Lead Qualification */}
          <Card className="mt-4">
            <CardContent className="p-4 space-y-4">
              <h3 className="text-sm font-semibold text-primary">📊 Lead Qualification</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Lead Type</Label>
                  <Select value={form.lead_type || "unknown"} onValueChange={(v) => u("lead_type", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unknown">Unknown</SelectItem>
                      <SelectItem value="legit">✅ Legit</SelectItem>
                      <SelectItem value="not_legit">❌ Not Legit</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Pipeline Stage</Label>
                  <Select value={form.pipeline_stage || "fresh"} onValueChange={(v) => u("pipeline_stage", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {pipelineStages.map((s) => (
                        <SelectItem key={s.id} value={s.name}>{s.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Enrollment Status</Label>
                  <Select value={form.enrolled_status || "not_enrolled"} onValueChange={(v) => u("enrolled_status", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="not_enrolled">Not Enrolled</SelectItem>
                      <SelectItem value="enrolled">Enrolled</SelectItem>
                      <SelectItem value="old_followup">Old Follow-up</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Ready to Pay Agency Fees?</Label>
                  <div className="flex items-center gap-2">
                    <Switch checked={form.ready_to_pay || false} onCheckedChange={(v) => u("ready_to_pay", v)} />
                    <span className="text-sm">{form.ready_to_pay ? "Yes" : "No"}</span>
                  </div>
                </div>
                {form.ready_to_pay && (
                  <div className="space-y-1.5">
                    <Label>Contract Offer Amount (₹)</Label>
                    <Input type="number" value={form.contract_offer_amount || ""} onChange={(e) => u("contract_offer_amount", e.target.value)} />
                  </div>
                )}
                <div className="space-y-2 sm:col-span-2">
                  <Label>Lead Score: {form.lead_score || 0}/10</Label>
                  <Slider value={[form.lead_score || 0]} min={0} max={10} step={1} onValueChange={([v]) => u("lead_score", v)} />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Score Note (why this score?) *</Label>
                  <Textarea value={form.score_note || ""} onChange={(e) => u("score_note", e.target.value)} rows={2} placeholder="Explain why you gave this score..." />
                </div>
                {showLostReason && (
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>Lost Reason *</Label>
                    <SmartSelect fieldName="lost_reason" value={form.lost_reason || ""} onChange={(v) => u("lost_reason", v)} placeholder="Select reason" />
                  </div>
                )}
                {showHoldReason && (
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>Hold Reason *</Label>
                    <Textarea value={form.hold_reason || ""} onChange={(e) => u("hold_reason", e.target.value)} rows={2} placeholder="Why is this client on hold?" />
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Maid Preferences */}
          <Card className="mt-4">
            <CardContent className="p-4 space-y-4">
              <h3 className="text-sm font-semibold text-primary">👤 Maid Preferences</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Age Min</Label>
                  <Input type="number" value={form.pref_age_min || ""} onChange={(e) => u("pref_age_min", e.target.value)} placeholder="e.g. 25" />
                </div>
                <div className="space-y-1.5">
                  <Label>Age Max</Label>
                  <Input type="number" value={form.pref_age_max || ""} onChange={(e) => u("pref_age_max", e.target.value)} placeholder="e.g. 45" />
                </div>
                <div className="space-y-1.5">
                  <Label>Preferred Religion</Label>
                  <SmartSelect fieldName="religion" value={form.pref_religion || ""} onChange={(v) => u("pref_religion", v)} placeholder="Any" />
                </div>
                <div className="space-y-1.5">
                  <Label>Preferred Caste</Label>
                  <Input value={form.pref_caste || ""} onChange={(e) => u("pref_caste", e.target.value)} placeholder="Any" />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Preferred Locations (multi-select)</Label>
                  <div className="flex flex-wrap gap-1.5 mb-1">
                    {(form.pref_locations || []).map((loc: string) => (
                      <Badge key={loc} variant="default" className="gap-1 text-[10px]">
                        {loc}
                        <span className="cursor-pointer" onClick={() => u("pref_locations", (form.pref_locations || []).filter((l: string) => l !== loc))}>×</span>
                      </Badge>
                    ))}
                  </div>
                  <SmartSelect fieldName="location" value="" onChange={(v) => {
                    if (v && !(form.pref_locations || []).includes(v)) {
                      u("pref_locations", [...(form.pref_locations || []), v]);
                    }
                  }} placeholder="Add location" />
                </div>
                <div className="space-y-1.5">
                  <Label>Experience Preference</Label>
                  <Select value={form.pref_experience || "any"} onValueChange={(v) => u("pref_experience", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="any">Any</SelectItem>
                      <SelectItem value="fresher">Fresher</SelectItem>
                      <SelectItem value="experienced">Experienced</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {form.pref_experience === "experienced" && (
                  <div className="space-y-1.5">
                    <Label>Min Experience (Years)</Label>
                    <Input type="number" value={form.pref_experience_years || ""} onChange={(e) => u("pref_experience_years", e.target.value)} placeholder="e.g. 2" />
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Contract Management (when enrolled) */}
          {form.enrolled_status === "enrolled" && (
            <Card className="mt-4">
              <CardContent className="p-4 space-y-4">
                <h3 className="text-sm font-semibold text-primary">📄 Contract Management</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Contract Start Date</Label>
                    <Input type="date" value={form.contract_start_date || ""} onChange={(e) => u("contract_start_date", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Contract End Date</Label>
                    <Input type="date" value={form.contract_end_date || ""} onChange={(e) => u("contract_end_date", e.target.value)} />
                  </div>
                  {daysLeft !== null && (
                    <div className="sm:col-span-2 rounded-md bg-muted p-3 text-center">
                      <p className="text-xs text-muted-foreground">Days Left</p>
                      <p className={`text-2xl font-bold ${daysLeft <= 7 ? "text-destructive" : daysLeft <= 30 ? "text-yellow-600" : "text-green-600"}`}>
                        {daysLeft}
                      </p>
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <Label>Payment Mode</Label>
                    <SmartSelect fieldName="payment_mode" value={form.payment_mode || ""} onChange={(v) => u("payment_mode", v)} placeholder="Select" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Payment Details</Label>
                    <Input value={form.payment_details || ""} onChange={(e) => u("payment_details", e.target.value)} placeholder="Transaction ID, reference..." />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Contract Document</Label>
                    <Input type="file" accept=".pdf,.jpg,.png,.jpeg" onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const path = `contracts/client_${Date.now()}_${file.name}`;
                      const { error } = await supabase.storage.from("maid-documents").upload(path, file);
                      if (!error) {
                        const { data } = supabase.storage.from("maid-documents").getPublicUrl(path);
                        u("contract_document_url", data.publicUrl);
                      }
                    }} />
                    {form.contract_document_url && <a href={form.contract_document_url} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline">View current document</a>}
                  </div>
                  <div className="space-y-1.5">
                    <Label>Payment Screenshot</Label>
                    <Input type="file" accept=".jpg,.png,.jpeg,.pdf" onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const path = `payments/client_${Date.now()}_${file.name}`;
                      const { error } = await supabase.storage.from("maid-documents").upload(path, file);
                      if (!error) {
                        const { data } = supabase.storage.from("maid-documents").getPublicUrl(path);
                        u("payment_screenshot_url", data.publicUrl);
                      }
                    }} />
                    {form.payment_screenshot_url && <a href={form.payment_screenshot_url} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline">View current screenshot</a>}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button onClick={handleSave}>Save Changes</Button>
          </div>
        </DialogContent>
      </Dialog>
      <ChangeReasonDialog open={showReason} onClose={() => setShowReason(false)} onConfirm={confirmSave} />
    </>
  );
}
