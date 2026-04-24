// CoupleWizard — dedicated 4-step flow when worker_type=couple.
// Worker A and Worker B treated as EQUAL workers (no "partner addon" feeling).
// Storage: A → main columns (name, age, gender, skills, …)
//          B → partner_* columns (partner_name, partner_age, partner_gender, partner_skills_detailed, …)
// Shared work prefs (services, salary, hours, work_type, area, lead source, etc.) live in formData as before.

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Card } from "@/components/ui/card";
import { Upload, X, User } from "lucide-react";
import { useRef } from "react";
import { useSkills } from "@/hooks/useSkills";
import { useServiceCategories } from "@/hooks/useServiceCategories";
import ServiceSelector from "@/components/shared/ServiceSelector";
import PrimaryServiceSelector from "@/components/shared/PrimaryServiceSelector";
import SalaryRangeSelector from "@/components/shared/SalaryRangeSelector";
import LeadSourceSelector from "@/components/shared/LeadSourceSelector";
import SmartCombobox from "@/components/SmartCombobox";
import { ServiceType } from "@/types/maid";

const LANGS = ["Hindi", "English", "Marathi", "Bengali", "Tamil", "Telugu", "Kannada", "Malayalam", "Gujarati", "Punjabi", "Odia"];
const GENDERS = [{ v: "female", l: "Female" }, { v: "male", l: "Male" }];

interface Props {
  step: number;
  data: Record<string, any>;
  onChange: (key: string, value: any) => void;
  selectedServices: ServiceType[];
  setSelectedServices: (s: ServiceType[]) => void;
  primaryService: string;
  setPrimaryService: (s: string) => void;
}

/** Step 0 — names + phones for both workers (essentials). */
function StepNames({ data, onChange }: { data: any; onChange: (k: string, v: any) => void }) {
  return (
    <div className="space-y-3">
      <div className="rounded-md border border-primary/30 bg-primary/5 p-2.5 text-[11px] text-primary">
        👫 Couple Registration — both workers will be saved as equal partners.
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <WorkerCard color="rose" emoji="👩" title="Worker A">
          <Field label="Full Name *" value={data.name || ""} onChange={(v) => onChange("name", v)} placeholder="e.g. Shilpa" />
          <Field label="Phone *" value={data.phone || ""} onChange={(v) => onChange("phone", v.replace(/\D/g, "").slice(0, 10))} placeholder="10 digits" type="tel" />
        </WorkerCard>
        <WorkerCard color="blue" emoji="👨" title="Worker B">
          <Field label="Full Name *" value={data.partner_name || ""} onChange={(v) => onChange("partner_name", v)} placeholder="e.g. Aman" />
          <Field label="Phone (optional)" value={data.partner_phone || ""} onChange={(v) => onChange("partner_phone", v.replace(/\D/g, "").slice(0, 10))} placeholder="10 digits" type="tel" />
        </WorkerCard>
      </div>
    </div>
  );
}

/** Step 1 — full per-worker details: gender, age, aadhaar, exp, languages. Skills come once services are chosen in step 2. */
function StepDetails({ data, onChange }: { data: any; onChange: (k: string, v: any) => void }) {
  const aLangs: string[] = data.languages || [];
  const bLangs: string[] = data.partner_languages || [];

  const toggleA = (l: string) =>
    onChange("languages", aLangs.includes(l) ? aLangs.filter((x) => x !== l) : [...aLangs, l]);
  const toggleB = (l: string) =>
    onChange("partner_languages", bLangs.includes(l) ? bLangs.filter((x) => x !== l) : [...bLangs, l]);

  return (
    <div className="grid gap-3 md:grid-cols-2">
      <WorkerCard color="rose" emoji="👩" title={`Worker A — ${data.name || "—"}`}>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Age" value={data.age || ""} onChange={(v) => onChange("age", v)} type="number" />
          <SegGroup label="Gender" value={data.gender || "female"} options={GENDERS} onChange={(v) => onChange("gender", v)} />
        </div>
        <Field label="Aadhaar" value={data.aadhaar_number || ""} onChange={(v) => onChange("aadhaar_number", v.replace(/\D/g, "").slice(0, 12))} placeholder="12 digits" />
        <Field label="Experience (yrs)" value={data.experience_years || ""} onChange={(v) => onChange("experience_years", v)} type="number" />
        <LangPicker selected={aLangs} onToggle={toggleA} />
      </WorkerCard>

      <WorkerCard color="blue" emoji="👨" title={`Worker B — ${data.partner_name || "—"}`}>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Age" value={data.partner_age || ""} onChange={(v) => onChange("partner_age", v)} type="number" />
          <SegGroup label="Gender" value={data.partner_gender || "male"} options={GENDERS} onChange={(v) => onChange("partner_gender", v)} />
        </div>
        <Field label="Aadhaar" value={data.partner_aadhaar_number || ""} onChange={(v) => onChange("partner_aadhaar_number", v.replace(/\D/g, "").slice(0, 12))} placeholder="12 digits" />
        <Field label="Experience (yrs)" value={data.partner_experience_years || ""} onChange={(v) => onChange("partner_experience_years", v)} type="number" />
        <LangPicker selected={bLangs} onToggle={toggleB} />
      </WorkerCard>
    </div>
  );
}

/** Step 2 — shared services + per-worker skills + shared work prefs. */
function StepWorkAndSkills({
  data, onChange, selectedServices, setSelectedServices, primaryService, setPrimaryService,
}: Pick<Props, "data" | "onChange" | "selectedServices" | "setSelectedServices" | "primaryService" | "setPrimaryService">) {
  const { getSkillsForService } = useSkills();
  const { labelMap } = useServiceCategories();
  const [customA, setCustomA] = useState<Record<string, string>>({});
  const [customB, setCustomB] = useState<Record<string, string>>({});

  const aSkills: Record<string, string[]> = selectedServices.reduce((acc, s) => {
    acc[s] = data[`skills_${s}`] || [];
    return acc;
  }, {} as Record<string, string[]>);
  const bSkills: Record<string, string[]> = data.partner_skills_detailed || {};

  const toggleA = (svc: string, sk: string) => {
    const cur = aSkills[svc] || [];
    onChange(`skills_${svc}`, cur.includes(sk) ? cur.filter((x) => x !== sk) : [...cur, sk]);
  };
  const toggleB = (svc: string, sk: string) => {
    const cur = bSkills[svc] || [];
    onChange("partner_skills_detailed", { ...bSkills, [svc]: cur.includes(sk) ? cur.filter((x) => x !== sk) : [...cur, sk] });
  };

  const addCustomA = (svc: string) => {
    const v = customA[svc]?.trim(); if (!v) return;
    const cur = aSkills[svc] || [];
    if (!cur.includes(v)) onChange(`skills_${svc}`, [...cur, v]);
    setCustomA((p) => ({ ...p, [svc]: "" }));
  };
  const addCustomB = (svc: string) => {
    const v = customB[svc]?.trim(); if (!v) return;
    const cur = bSkills[svc] || [];
    if (!cur.includes(v)) onChange("partner_skills_detailed", { ...bSkills, [svc]: [...cur, v] });
    setCustomB((p) => ({ ...p, [svc]: "" }));
  };

  const workAreas: string[] = data.work_areas || [];
  const toggleArea = (a: string) =>
    onChange("work_areas", workAreas.includes(a) ? workAreas.filter((x) => x !== a) : [...workAreas, a]);

  return (
    <div className="space-y-3">
      {/* Services chosen by couple as a unit */}
      <Card className="p-3">
        <Label className="text-xs font-semibold uppercase tracking-wide text-primary">Services Couple Offers</Label>
        <div className="mt-2">
          <ServiceSelector selected={selectedServices as any} onChange={(v) => setSelectedServices(v as any)} />
        </div>
        {selectedServices.length > 1 && (
          <div className="mt-2">
            <PrimaryServiceSelector services={selectedServices as any} value={primaryService} onChange={setPrimaryService} />
          </div>
        )}
      </Card>

      {/* Per-worker skills — clearly split */}
      {selectedServices.length > 0 && (
        <div className="grid gap-3 md:grid-cols-2">
          <WorkerCard color="rose" emoji="👩" title={`Skills of ${data.name || "Worker A"}`}>
            {selectedServices.map((svc) => {
              const dbSkills = getSkillsForService(svc as any);
              const sel = aSkills[svc] || [];
              const customs = sel.filter((s) => !dbSkills.includes(s));
              const all = [...dbSkills, ...customs];
              return (
                <div key={svc} className="space-y-1 rounded border bg-muted/20 p-1.5">
                  <p className="text-[10px] font-medium text-muted-foreground">{labelMap[svc] || svc}</p>
                  <div className="flex flex-wrap gap-1">
                    {all.length === 0 && <span className="text-[10px] italic text-muted-foreground">+ custom</span>}
                    {all.map((sk) => (
                      <Badge key={sk} variant={sel.includes(sk) ? "default" : "outline"}
                        className="cursor-pointer text-[10px]" onClick={() => toggleA(svc, sk)}>{sk}</Badge>
                    ))}
                  </div>
                  <div className="flex gap-1">
                    <Input className="h-6 text-[11px]" placeholder="+ custom" value={customA[svc] || ""}
                      onChange={(e) => setCustomA((p) => ({ ...p, [svc]: e.target.value }))} />
                    {customA[svc]?.trim() && (
                      <button type="button" className="text-[10px] font-medium text-primary" onClick={() => addCustomA(svc)}>Add</button>
                    )}
                  </div>
                </div>
              );
            })}
          </WorkerCard>

          <WorkerCard color="blue" emoji="👨" title={`Skills of ${data.partner_name || "Worker B"}`}>
            {selectedServices.map((svc) => {
              const dbSkills = getSkillsForService(svc as any);
              const sel = bSkills[svc] || [];
              const customs = sel.filter((s) => !dbSkills.includes(s));
              const all = [...dbSkills, ...customs];
              return (
                <div key={svc} className="space-y-1 rounded border bg-muted/20 p-1.5">
                  <p className="text-[10px] font-medium text-muted-foreground">{labelMap[svc] || svc}</p>
                  <div className="flex flex-wrap gap-1">
                    {all.length === 0 && <span className="text-[10px] italic text-muted-foreground">+ custom</span>}
                    {all.map((sk) => (
                      <Badge key={sk} variant={sel.includes(sk) ? "default" : "outline"}
                        className="cursor-pointer text-[10px]" onClick={() => toggleB(svc, sk)}>{sk}</Badge>
                    ))}
                  </div>
                  <div className="flex gap-1">
                    <Input className="h-6 text-[11px]" placeholder="+ custom" value={customB[svc] || ""}
                      onChange={(e) => setCustomB((p) => ({ ...p, [svc]: e.target.value }))} />
                    {customB[svc]?.trim() && (
                      <button type="button" className="text-[10px] font-medium text-primary" onClick={() => addCustomB(svc)}>Add</button>
                    )}
                  </div>
                </div>
              );
            })}
          </WorkerCard>
        </div>
      )}

      {/* Shared work prefs */}
      <Card className="space-y-3 p-3">
        <Label className="text-xs font-semibold uppercase tracking-wide text-primary">Shared Work Preferences (one time)</Label>

        <div className="grid gap-2 md:grid-cols-2">
          <div className="space-y-1">
            <Label className="text-[11px]">Work Type</Label>
            <div className="flex gap-1">
              {[{ v: "full_time", l: "Full Time" }, { v: "part_time", l: "Part Time" }, { v: "live_in", l: "Live-in" }].map((o) => (
                <button key={o.v} type="button" onClick={() => onChange("work_type", o.v)}
                  className={`flex-1 rounded border px-2 py-1 text-[11px] ${data.work_type === o.v ? "border-primary bg-primary/10 font-medium text-primary" : "border-border hover:bg-muted"}`}>
                  {o.l}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Hours / day</Label>
            <div className="flex gap-1">
              {["8", "10", "12", "24"].map((h) => (
                <button key={h} type="button" onClick={() => onChange("work_hours", h)}
                  className={`flex-1 rounded border px-2 py-1 text-[11px] ${data.work_hours === h ? "border-primary bg-primary/10 font-medium text-primary" : "border-border hover:bg-muted"}`}>
                  {h}h
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-md border bg-muted/30 px-2 py-1.5">
          <div>
            <Label className="text-[11px]">Both Live-in?</Label>
            <p className="text-[10px] text-muted-foreground">Couple stays at client's place</p>
          </div>
          <Switch checked={!!data.both_live_in} onCheckedChange={(v) => onChange("both_live_in", v)} />
        </div>

        <div className="space-y-1">
          <Label className="text-[11px]">Main Work Areas (couple) *</Label>
          <SmartCombobox value="" onChange={(v) => v && toggleArea(v)} fieldName="work_area" placeholder="Add area…" />
          {workAreas.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-1">
              {workAreas.map((a) => (
                <Badge key={a} variant="default" className="text-[10px]">
                  {a}
                  <button type="button" onClick={() => toggleArea(a)} className="ml-1"><X className="h-2.5 w-2.5" /></button>
                </Badge>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-1">
          <Label className="text-[11px]">Combined Salary Expectation (₹)</Label>
          <SalaryRangeSelector workType={data.work_type || "full_time"} min={data.salary_min} max={data.salary_max}
            onChange={(min, max) => { onChange("salary_min", min); onChange("salary_max", max); }} />
          <p className="text-[10px] text-muted-foreground">Combined package for both workers</p>
        </div>

        <LeadSourceSelector value={data.lead_source || ""} detail={data.lead_source_detail || ""}
          onChange={(s, d) => { onChange("lead_source", s); onChange("lead_source_detail", d); }} />
      </Card>
    </div>
  );
}

/** Step 3 — documents per worker. */
function StepDocs({ data, onChange }: { data: any; onChange: (k: string, v: any) => void }) {
  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-2">
        <WorkerCard color="rose" emoji="👩" title={`${data.name || "Worker A"} — Documents`}>
          <DocBtn docKey="aadhaar_front" label="Aadhaar Front" data={data} onChange={onChange} />
          <DocBtn docKey="aadhaar_back" label="Aadhaar Back" data={data} onChange={onChange} />
          <DocBtn docKey="maid_photo" label="Photo" data={data} onChange={onChange} />
        </WorkerCard>
        <WorkerCard color="blue" emoji="👨" title={`${data.partner_name || "Worker B"} — Documents`}>
          <DocBtn docKey="partner_aadhaar_front" label="Aadhaar Front" data={data} onChange={onChange} />
          <DocBtn docKey="partner_aadhaar_back" label="Aadhaar Back" data={data} onChange={onChange} />
          <DocBtn docKey="partner_photo" label="Photo" data={data} onChange={onChange} />
        </WorkerCard>
      </div>

      <Card className="p-3">
        <Label className="text-xs font-semibold uppercase tracking-wide text-primary">Notes (couple)</Label>
        <textarea
          className="mt-1 w-full rounded-md border border-input bg-background p-2 text-xs"
          rows={3}
          placeholder="Caller notes about the couple…"
          value={data.caller_notes || ""}
          onChange={(e) => onChange("caller_notes", e.target.value)}
        />
      </Card>
    </div>
  );
}

// ---------- shared sub-components ----------

function WorkerCard({ children, color, emoji, title }: { children: React.ReactNode; color: "rose" | "blue"; emoji: string; title: string }) {
  const ring = color === "rose" ? "border-pink-500/40" : "border-blue-500/40";
  const bg = color === "rose" ? "bg-pink-500/5" : "bg-blue-500/5";
  const dot = color === "rose" ? "text-pink-600 dark:text-pink-400" : "text-blue-600 dark:text-blue-400";
  return (
    <div className={`space-y-2 rounded-lg border-2 ${ring} ${bg} p-2.5`}>
      <div className={`flex items-center gap-1.5 border-b border-dashed border-border pb-1.5 text-[11px] font-bold uppercase tracking-wide ${dot}`}>
        <span className="text-base leading-none">{emoji}</span> {title}
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function Field({ label, value, onChange, placeholder, type }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string }) {
  return (
    <div className="space-y-1">
      <Label className="text-[11px]">{label}</Label>
      <Input className="h-8 text-xs" type={type || "text"} placeholder={placeholder} value={value}
        onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function SegGroup({ label, value, options, onChange }: { label: string; value: string; options: { v: string; l: string }[]; onChange: (v: string) => void }) {
  return (
    <div className="space-y-1">
      <Label className="text-[11px]">{label}</Label>
      <div className="flex gap-1">
        {options.map((o) => (
          <button key={o.v} type="button" onClick={() => onChange(o.v)}
            className={`flex-1 rounded border px-2 py-1 text-[11px] ${value === o.v ? "border-primary bg-primary/10 font-medium text-primary" : "border-border hover:bg-muted"}`}>
            {o.l}
          </button>
        ))}
      </div>
    </div>
  );
}

function LangPicker({ selected, onToggle }: { selected: string[]; onToggle: (l: string) => void }) {
  return (
    <div className="space-y-1">
      <Label className="text-[11px]">Languages</Label>
      <div className="flex flex-wrap gap-1">
        {LANGS.map((l) => (
          <Badge key={l} variant={selected.includes(l) ? "default" : "outline"}
            className="cursor-pointer text-[10px]" onClick={() => onToggle(l)}>{l}</Badge>
        ))}
      </div>
    </div>
  );
}

function DocBtn({ docKey, label, data, onChange }: { docKey: string; label: string; data: any; onChange: (k: string, v: any) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const preview = data[`${docKey}_preview`];
  return (
    <div>
      <button type="button" onClick={() => ref.current?.click()}
        className="flex h-20 w-full flex-col items-center justify-center rounded-md border-2 border-dashed border-border bg-muted/50 hover:border-primary">
        {preview ? <img src={preview} alt={label} className="h-full w-full rounded-md object-cover" /> : <><Upload className="h-4 w-4 text-muted-foreground" /><span className="mt-1 text-[10px] text-muted-foreground">{label}</span></>}
      </button>
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) { onChange(`${docKey}_file`, f); onChange(`${docKey}_preview`, URL.createObjectURL(f)); } }} />
    </div>
  );
}

// ---------- main wizard router ----------

export default function CoupleWizard(props: Props) {
  const { step } = props;
  if (step === 0) return <StepNames data={props.data} onChange={props.onChange} />;
  if (step === 1) return <StepDetails data={props.data} onChange={props.onChange} />;
  if (step === 2) return <StepWorkAndSkills {...props} />;
  return <StepDocs data={props.data} onChange={props.onChange} />;
}

export const COUPLE_STEPS = ["Names", "Worker Details", "Work & Skills", "Documents"];

export function coupleStepError(step: number, data: Record<string, any>, selectedServices: ServiceType[]): string | null {
  const isValidPhone = (p: string) => /^\d{10}$/.test((p || "").replace(/\s/g, ""));
  switch (step) {
    case 0:
      if (!data.name?.trim()) return "Enter Worker A name";
      if (!isValidPhone(data.phone)) return "Worker A phone must be 10 digits";
      if (!data.partner_name?.trim()) return "Enter Worker B name";
      return null;
    case 1:
      return null;
    case 2: {
      if (selectedServices.length === 0) return "Select at least one service the couple offers";
      const missingA = selectedServices.filter((s) => !(data[`skills_${s}`]?.length > 0));
      if (missingA.length > 0) return `Pick at least 1 skill for ${data.name || "Worker A"} per service`;
      const bSkills = data.partner_skills_detailed || {};
      const missingB = selectedServices.filter((s) => !(bSkills[s]?.length > 0));
      if (missingB.length > 0) return `Pick at least 1 skill for ${data.partner_name || "Worker B"} per service`;
      if (!data.work_type) return "Select work type";
      if (!data.work_hours) return "Select hours";
      if (!(data.work_areas?.length > 0)) return "Add main work area";
      return null;
    }
    default:
      return null;
  }
}
