import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import SmartSelect from "@/components/SmartSelect";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { logActivity } from "@/lib/activityLogger";
import ChangeReasonDialog from "./ChangeReasonDialog";
import { Slider } from "@/components/ui/slider";
import { Card, CardContent } from "@/components/ui/card";
import MaidPreferencesForm from "@/components/shared/MaidPreferencesForm";
import ClientRequirementsManager from "@/components/shared/ClientRequirementsManager";
import AssignmentManager from "@/components/shared/AssignmentManager";
import SharePipelineView from "@/components/shared/SharePipelineView";
import AddressBlock from "@/components/shared/AddressBlock";
import LeadSourceSelector from "@/components/shared/LeadSourceSelector";
import SearchableSelectWithAdd from "@/components/shared/SearchableSelectWithAdd";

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
  const [lostReasonOpts, setLostReasonOpts] = useState<{ id: string; name: string }[]>([]);
  const [holdReasonOpts, setHoldReasonOpts] = useState<{ id: string; name: string }[]>([]);
  const { toast } = useToast();

  useEffect(() => { setForm({ ...client }); }, [client]);

  const loadReasons = async () => {
    const [{ data: lr }, { data: hr }] = await Promise.all([
      supabase.from("lost_reasons").select("id,name").eq("is_active", true).order("sort_order"),
      supabase.from("hold_reasons").select("id,name").eq("is_active", true).order("sort_order"),
    ]);
    setLostReasonOpts(lr || []);
    setHoldReasonOpts(hr || []);
  };

  useEffect(() => { if (open) loadReasons(); }, [open]);

  const u = (k: string, v: any) => setForm((p: any) => ({ ...p, [k]: v }));

  const getChanges = (): { field: string; old: string; new: string }[] => {
    const changes: { field: string; old: string; new: string }[] = [];
    const fields = ["client_name", "phone", "email", "status", "lead_type", "ready_to_pay", "contract_offer_amount", "lead_score", "score_note", "pipeline_stage", "lost_reason", "hold_reason", "enrolled_status", "contract_start_date", "contract_end_date", "payment_details", "payment_mode", "contract_document_url", "payment_screenshot_url", "pref_age_min", "pref_age_max", "pref_religion", "pref_caste", "pref_experience", "pref_experience_years", "special_requirements", "ready_to_pay_status", "date_of_birth", "marriage_anniversary", "marital_status", "lead_source", "lead_source_detail", "address_flat", "address_building", "address_landmark", "address_area", "address_city", "address_state", "address_pincode"];
    fields.forEach((f) => {
      if (String(form[f] ?? "") !== String(client[f] ?? "")) {
        changes.push({ field: f, old: String(client[f] ?? ""), new: String(form[f] ?? "") });
      }
    });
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
      special_requirements: form.special_requirements || null,
      status: form.status,
      lead_type: form.lead_type || "unknown",
      ready_to_pay: form.ready_to_pay || false,
      ready_to_pay_status: form.ready_to_pay_status || "not_asked",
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
      pref_notes: form.pref_notes || null,
      date_of_birth: form.date_of_birth || null,
      marriage_anniversary: form.marriage_anniversary || null,
      marital_status: form.marital_status || null,
      lead_source: form.lead_source || null,
      lead_source_detail: form.lead_source_detail || null,
      address_flat: form.address_flat || null,
      address_building: form.address_building || null,
      address_landmark: form.address_landmark || null,
      address_area: form.address_area || null,
      address_city: form.address_city || null,
      address_state: form.address_state || null,
      address_pincode: form.address_pincode || null,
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
    onSaved({ ...client, ...form });
    onClose();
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
            <DialogDescription>Update client details, requirements, and contract info.</DialogDescription>
          </DialogHeader>

          {/* Section 1: Basic Info — Name, Phone, Email */}
          <Card>
            <CardContent className="p-4 space-y-3">
              <h3 className="text-sm font-semibold text-primary">📋 Basic Info</h3>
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
                  <Label>Date of Birth</Label>
                  <Input type="date" value={form.date_of_birth || ""} onChange={(e) => u("date_of_birth", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Marriage Anniversary</Label>
                  <Input type="date" value={form.marriage_anniversary || ""} onChange={(e) => u("marriage_anniversary", e.target.value)} />
                </div>
              </div>
              <div className="mt-3">
                <LeadSourceSelector
                  category="client"
                  value={form.lead_source}
                  detail={form.lead_source_detail}
                  onChange={(patch) => setForm((p: any) => ({ ...p, ...patch }))}
                />
              </div>
              <div className="mt-3">
                <AddressBlock
                  data={form}
                  onChange={(k, v) => setForm((p: any) => ({ ...p, [k]: v }))}
                />
              </div>
            </CardContent>
          </Card>

          {/* Section 2: Requirements — Unified shared component */}
          <Card className="mt-4">
            <CardContent className="p-4">
              <ClientRequirementsManager clientId={client.id} compact />
            </CardContent>
          </Card>

          {/* Section 3: Maid Preferences */}
          <div className="mt-4">
            <MaidPreferencesForm form={form} onChange={u} />
          </div>

          {/* Section 4: Lead Qualification */}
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
                  <SearchableSelectWithAdd
                    value={form.pipeline_stage || "fresh"}
                    onChange={(v) => u("pipeline_stage", v)}
                    options={pipelineStages.map((s) => s.name)}
                    placeholder="Select stage"
                    searchPlaceholder="Search or type new stage..."
                    addNew={{
                      fieldName: "pipeline_stage",
                      table: "pipeline_stages",
                      extraInsert: { category: "active", sort_order: pipelineStages.length + 1 },
                      createdBy: "Admin",
                    }}
                  />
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
                <div className="space-y-1.5">
                  <Label>Ready to Pay Agency Fees? *</Label>
                  <Select value={form.ready_to_pay_status || (form.ready_to_pay ? "yes" : "not_asked")} onValueChange={(v) => { u("ready_to_pay_status", v); u("ready_to_pay", v === "yes"); }}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="not_asked">Not Asked</SelectItem>
                      <SelectItem value="yes">Yes</SelectItem>
                      <SelectItem value="no">No</SelectItem>
                      <SelectItem value="maybe_later">Maybe Later</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {(form.ready_to_pay_status === "yes" || form.ready_to_pay) && (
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
                  <Label>Score Note</Label>
                  <Textarea value={form.score_note || ""} onChange={(e) => u("score_note", e.target.value)} rows={2} placeholder="Explain why you gave this score..." />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Special Requirements</Label>
                  <Textarea value={form.special_requirements || ""} onChange={(e) => u("special_requirements", e.target.value)} rows={2} />
                </div>
                {showLostReason && (
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>Lost Reason *</Label>
                    <SearchableSelectWithAdd
                      value={form.lost_reason || ""}
                      onChange={(v) => u("lost_reason", v)}
                      options={lostReasonOpts.map((r) => r.name)}
                      placeholder="Select or add lost reason"
                      searchPlaceholder="Search or type new lost reason..."
                      addNew={{
                        fieldName: "lost_reason",
                        table: "lost_reasons",
                        onAdded: async () => { await loadReasons(); },
                        createdBy: "Admin",
                      }}
                    />
                  </div>
                )}
                {showHoldReason && (
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>Hold Reason *</Label>
                    <SearchableSelectWithAdd
                      value={form.hold_reason || ""}
                      onChange={(v) => u("hold_reason", v)}
                      options={holdReasonOpts.map((r) => r.name)}
                      placeholder="Select or add hold reason"
                      searchPlaceholder="Search or type new hold reason..."
                      addNew={{
                        fieldName: "hold_reason",
                        table: "hold_reasons",
                        onAdded: async () => { await loadReasons(); },
                        createdBy: "Admin",
                      }}
                    />
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Section 5: Contract (when enrolled) */}
          {form.enrolled_status === "enrolled" && (
            <>
              {/* Assignments */}
              <Card className="mt-4">
                <CardContent className="p-4">
                  <AssignmentManager entityType="client" entityId={client.id} />
                </CardContent>
              </Card>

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
                      {form.contract_document_url && <a href={form.contract_document_url} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline">View document</a>}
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
                      {form.payment_screenshot_url && <a href={form.payment_screenshot_url} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline">View screenshot</a>}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </>
          )}

          {/* Share Pipeline — always visible */}
          <Card className="mt-4">
            <CardContent className="p-4">
              <SharePipelineView entityType="client" entityId={client.id} />
            </CardContent>
          </Card>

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
