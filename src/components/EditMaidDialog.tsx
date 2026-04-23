import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { SERVICE_LABELS, ServiceType, MaidProfile, MaidStatus } from "@/types/maid";
import { MUMBAI_AREAS } from "@/data/serviceSkills";
import CommunitySelect from "@/components/shared/CommunitySelect";
import DOBAgeInput from "@/components/shared/DOBAgeInput";
import MaritalStatusSelector from "@/components/shared/MaritalStatusSelector";
import SalaryRangeSelector from "@/components/shared/SalaryRangeSelector";
import LeadSourceSelector from "@/components/shared/LeadSourceSelector";
import AddressBlock from "@/components/shared/AddressBlock";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { logActivity } from "@/lib/activityLogger";
import ChangeReasonDialog from "./ChangeReasonDialog";

interface Props {
  maid: MaidProfile;
  open: boolean;
  onClose: () => void;
  onSaved: (updated: MaidProfile) => void;
}

export default function EditMaidDialog({ maid, open, onClose, onSaved }: Props) {
  const [form, setForm] = useState({ ...maid });
  const [showReason, setShowReason] = useState(false);
  const { toast } = useToast();

  const u = (k: string, v: any) => setForm((p) => ({ ...p, [k]: v }));

  const getChanges = (): { field: string; old: string; new: string }[] => {
    const changes: { field: string; old: string; new: string }[] = [];
    const fields = ["name", "phone", "alt_phone", "age", "date_of_birth", "gender", "religion", "community", "work_area", "current_address", "native_place", "work_type", "work_hours", "salary_expectation", "salary_min", "salary_max", "experience_years", "status", "caller_notes", "lead_source", "lead_source_detail", "marital_status", "marriage_anniversary", "divorce_notes", "address_flat", "address_building", "address_landmark", "address_area", "address_city", "address_state", "address_pincode"] as const;
    fields.forEach((f) => {
      if (String((form as any)[f] ?? "") !== String((maid as any)[f] ?? "")) {
        changes.push({ field: f, old: String((maid as any)[f] ?? ""), new: String((form as any)[f] ?? "") });
      }
    });
    return changes;
  };

  const handleSave = () => {
    const changes = getChanges();
    if (changes.length === 0) {
      toast({ title: "No changes detected" });
      return;
    }
    setShowReason(true);
  };

  const confirmSave = async (reason: string) => {
    const changes = getChanges();
    const { error } = await supabase.from("maids").update({
      name: form.name,
      phone: form.phone,
      alt_phone: form.alt_phone || null,
      age: form.age || null,
      date_of_birth: (form as any).date_of_birth || null,
      gender: form.gender,
      religion: form.religion || null,
      community: (form as any).community || null,
      work_area: form.work_area,
      current_address: form.current_address,
      native_place: form.native_place || null,
      work_type: form.work_type,
      work_hours: form.work_hours,
      salary_expectation: form.salary_expectation || null,
      salary_min: (form as any).salary_min || null,
      salary_max: (form as any).salary_max || null,
      experience_years: form.experience_years || null,
      status: form.status,
      caller_notes: form.caller_notes || null,
      lead_source: form.lead_source,
      lead_source_detail: (form as any).lead_source_detail || null,
      marital_status: (form as any).marital_status || null,
      marriage_anniversary: (form as any).marriage_anniversary || null,
      divorce_notes: (form as any).divorce_notes || null,
      address_flat: (form as any).address_flat || null,
      address_building: (form as any).address_building || null,
      address_landmark: (form as any).address_landmark || null,
      address_area: (form as any).address_area || null,
      address_city: (form as any).address_city || null,
      address_state: (form as any).address_state || null,
      address_pincode: (form as any).address_pincode || null,
    } as any).eq("id", maid.id);

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
      return;
    }

    // Log all changes
    for (const c of changes) {
      await supabase.from("change_logs").insert({
        entity_type: "maid",
        entity_id: maid.id,
        field_name: c.field,
        old_value: c.old,
        new_value: c.new,
        changed_by: "Admin",
        reason,
      });
    }

    logActivity("maid_edited", `Edited ${maid.name}: ${changes.map((c) => c.field).join(", ")}`, "maid", maid.id);
    toast({ title: "Maid Updated ✅" });
    setShowReason(false);
    onSaved({ ...maid, ...form });
    onClose();
  };

  const toggleService = (s: ServiceType) => {
    const svcs = [...(form.services as ServiceType[])];
    u("services", svcs.includes(s) ? svcs.filter((x) => x !== s) : [...svcs, s]);
  };

  return (
    <>
      <Dialog open={open && !showReason} onOpenChange={(o) => { if (!o) onClose(); }}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Maid — {maid.name}</DialogTitle>
            <DialogDescription>Update maid profile details. All changes require a reason.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Name *</Label>
              <Input value={form.name} onChange={(e) => u("name", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Phone *</Label>
              <Input value={form.phone} onChange={(e) => u("phone", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Alt Phone</Label>
              <Input value={form.alt_phone || ""} onChange={(e) => u("alt_phone", e.target.value)} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <DOBAgeInput
                dob={(form as any).date_of_birth}
                age={form.age}
                onChange={(patch) => setForm((p: any) => ({ ...p, ...patch }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Gender</Label>
              <Select value={form.gender} onValueChange={(v) => u("gender", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="female">Female</SelectItem>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Religion</Label>
              <Input value={form.religion || ""} onChange={(e) => u("religion", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Community</Label>
              <CommunitySelect religion={form.religion || ""} value={(form as any).community || ""} onChange={(v) => u("community", v)} />
            </div>
            <div className="space-y-1.5">
              <Label>Work Area *</Label>
              <Select value={form.work_area} onValueChange={(v) => u("work_area", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{MUMBAI_AREAS.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => u("status", v as MaidStatus)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                  <SelectItem value="on_hold">On Hold</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Work Type</Label>
              <Select value={form.work_type} onValueChange={(v) => u("work_type", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="full_time">Full Time</SelectItem>
                  <SelectItem value="part_time">Part Time</SelectItem>
                  <SelectItem value="live_in">Live In</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Work Hours</Label>
              <Select value={form.work_hours} onValueChange={(v) => u("work_hours", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["1","2","3","4","5","6","7","8","10","12","24"].map((h) => (
                    <SelectItem key={h} value={h}>{h === "24" ? "24 Hrs (Live-in)" : `${h} Hrs`}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <SalaryRangeSelector
                workType={form.work_type || "full_time"}
                min={(form as any).salary_min}
                max={(form as any).salary_max}
                onChange={(min, max) => setForm((p: any) => ({
                  ...p,
                  salary_min: min,
                  salary_max: max,
                  salary_expectation: max ?? p.salary_expectation,
                }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Experience (years)</Label>
              <Input type="number" value={form.experience_years || ""} onChange={(e) => u("experience_years", parseInt(e.target.value) || null)} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Current Address (legacy)</Label>
              <Input value={form.current_address} onChange={(e) => u("current_address", e.target.value)} />
              <p className="text-[10px] text-muted-foreground">Auto-composed below — edit only for free-form override.</p>
            </div>
            <div className="sm:col-span-2">
              <AddressBlock
                data={form as any}
                onChange={(k, v) => setForm((p: any) => ({ ...p, [k]: v }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Native Place</Label>
              <Input value={form.native_place || ""} onChange={(e) => u("native_place", e.target.value)} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <MaritalStatusSelector
                status={(form as any).marital_status}
                anniversary={(form as any).marriage_anniversary}
                divorceNotes={(form as any).divorce_notes}
                onChange={(patch) => setForm((p: any) => ({ ...p, ...patch }))}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <LeadSourceSelector
                category="maid"
                value={form.lead_source}
                detail={(form as any).lead_source_detail}
                onChange={(patch) => setForm((p: any) => ({ ...p, ...patch }))}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Services</Label>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(SERVICE_LABELS) as ServiceType[]).map((s) => (
                  <Badge key={s} variant={(form.services as ServiceType[]).includes(s) ? "default" : "outline"} className="cursor-pointer" onClick={() => toggleService(s)}>
                    {SERVICE_LABELS[s]}
                  </Badge>
                ))}
              </div>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Caller Notes</Label>
              <Textarea value={form.caller_notes || ""} onChange={(e) => u("caller_notes", e.target.value)} rows={2} />
            </div>
          </div>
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
