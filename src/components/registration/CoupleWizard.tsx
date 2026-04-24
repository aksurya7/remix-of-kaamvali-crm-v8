// CoupleWizard — single-screen TABBED layout for Couple registration.
// Tabs: [ Worker A ] [ Worker B ] [ Shared ]
// Reuses existing global modules:
//   - WorkTypeHoursSelector  (work_type + hours auto-logic, backed by useWorkTypes)
//   - LeadSourceSelector     (DB-driven lead_sources)
//   - SalaryRangeSelector    (DB-driven salary_presets)
//   - ServiceSelector        (DB-driven service_categories)
//   - PrimaryServiceSelector
//   - useSkills              (DB-driven custom_skills, per service)
//   - SmartCombobox          (DB-suggested work area chips)
//
// Storage:
//   Worker A → main columns (name, age, gender, aadhaar_number, skills_*, languages, experience_years)
//   Worker B → partner_*    (partner_name, partner_age, partner_gender, partner_aadhaar_number,
//                            partner_skills_detailed, partner_languages, partner_experience_years)

import { useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Upload } from "lucide-react";
import { useSkills } from "@/hooks/useSkills";
import { useServiceCategories } from "@/hooks/useServiceCategories";
import ServiceSelector from "@/components/shared/ServiceSelector";
import PrimaryServiceSelector from "@/components/shared/PrimaryServiceSelector";
import SalaryRangeSelector from "@/components/shared/SalaryRangeSelector";
import LeadSourceSelector from "@/components/shared/LeadSourceSelector";
import WorkTypeHoursSelector from "@/components/shared/WorkTypeHoursSelector";
import SmartCombobox from "@/components/SmartCombobox";
import { ServiceType } from "@/types/maid";

const LANGS = ["Hindi", "English", "Marathi", "Bengali", "Tamil", "Telugu", "Kannada", "Malayalam", "Gujarati", "Punjabi", "Odia"];
const GENDERS = [{ v: "female", l: "Female" }, { v: "male", l: "Male" }];

interface Props {
  data: Record<string, any>;
  onChange: (key: string, value: any) => void;
  selectedServices: ServiceType[];
  setSelectedServices: (s: ServiceType[]) => void;
  primaryService: string;
  setPrimaryService: (s: string) => void;
}

// Step constants kept for backward-compat with Register.tsx (single virtual step).
export const COUPLE_STEPS = ["Couple Profile"];

export default function CoupleWizard(props: Props) {
  const { data, onChange, selectedServices, setSelectedServices, primaryService, setPrimaryService } = props;

  return (
    <div className="space-y-3">
      <div className="rounded-md border border-primary/30 bg-primary/5 p-2.5 text-[11px] text-primary">
        👫 Couple Registration — switch tabs to fill each worker independently. Skills are kept separate per worker.
      </div>

      <Tabs defaultValue="a" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="a" className="data-[state=active]:bg-pink-500/15 data-[state=active]:text-pink-700 dark:data-[state=active]:text-pink-300">
            👩 Worker A {data.name ? `· ${data.name}` : ""}
          </TabsTrigger>
          <TabsTrigger value="b" className="data-[state=active]:bg-blue-500/15 data-[state=active]:text-blue-700 dark:data-[state=active]:text-blue-300">
            👨 Worker B {data.partner_name ? `· ${data.partner_name}` : ""}
          </TabsTrigger>
          <TabsTrigger value="shared">⚙️ Shared</TabsTrigger>
        </TabsList>

        {/* ---------------- WORKER A ---------------- */}
        <TabsContent value="a" className="mt-3">
          <WorkerPanel
            color="rose"
            data={data}
            onChange={onChange}
            selectedServices={selectedServices}
            keys={WORKER_A_KEYS}
            heading="Worker A Details"
          />
        </TabsContent>

        {/* ---------------- WORKER B ---------------- */}
        <TabsContent value="b" className="mt-3">
          <WorkerPanel
            color="blue"
            data={data}
            onChange={onChange}
            selectedServices={selectedServices}
            keys={WORKER_B_KEYS}
            heading="Worker B Details"
          />
        </TabsContent>

        {/* ---------------- SHARED ---------------- */}
        <TabsContent value="shared" className="mt-3">
          <SharedPanel
            data={data}
            onChange={onChange}
            selectedServices={selectedServices}
            setSelectedServices={setSelectedServices}
            primaryService={primaryService}
            setPrimaryService={setPrimaryService}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ------------------- key maps so the panel is symmetrical -------------------

interface WorkerKeys {
  name: string;
  phone: string;
  aadhaar: string;
  age: string;
  gender: string;
  experience: string;
  languages: string;
  skillsKeyFor: (svc: string) => string; // returns formData key for skills of given service
  skillsRead: (data: any, svc: string) => string[];
  skillsWrite: (data: any, svc: string, value: string[]) => { key: string; value: any };
  docPrefix: string; // "" for A, "partner_" for B
  defaultGender: string;
}

const WORKER_A_KEYS: WorkerKeys = {
  name: "name",
  phone: "phone",
  aadhaar: "aadhaar_number",
  age: "age",
  gender: "gender",
  experience: "experience_years",
  languages: "languages",
  skillsKeyFor: (svc) => `skills_${svc}`,
  skillsRead: (data, svc) => data[`skills_${svc}`] || [],
  skillsWrite: (_data, svc, value) => ({ key: `skills_${svc}`, value }),
  docPrefix: "",
  defaultGender: "female",
};

const WORKER_B_KEYS: WorkerKeys = {
  name: "partner_name",
  phone: "partner_phone",
  aadhaar: "partner_aadhaar_number",
  age: "partner_age",
  gender: "partner_gender",
  experience: "partner_experience_years",
  languages: "partner_languages",
  skillsKeyFor: () => "partner_skills_detailed",
  skillsRead: (data, svc) => (data.partner_skills_detailed || {})[svc] || [],
  skillsWrite: (data, svc, value) => ({
    key: "partner_skills_detailed",
    value: { ...(data.partner_skills_detailed || {}), [svc]: value },
  }),
  docPrefix: "partner_",
  defaultGender: "male",
};

// ------------------- Worker panel (same structure for A and B) -------------------

function WorkerPanel({
  color,
  data,
  onChange,
  selectedServices,
  keys,
  heading,
}: {
  color: "rose" | "blue";
  data: any;
  onChange: (k: string, v: any) => void;
  selectedServices: ServiceType[];
  keys: WorkerKeys;
  heading: string;
}) {
  const { getSkillsForService } = useSkills();
  const { labelMap } = useServiceCategories();
  const [customSkill, setCustomSkill] = useState<Record<string, string>>({});

  const langs: string[] = data[keys.languages] || [];
  const toggleLang = (l: string) =>
    onChange(keys.languages, langs.includes(l) ? langs.filter((x) => x !== l) : [...langs, l]);

  const toggleSkill = (svc: string, sk: string) => {
    const cur = keys.skillsRead(data, svc);
    const next = cur.includes(sk) ? cur.filter((x) => x !== sk) : [...cur, sk];
    const { key, value } = keys.skillsWrite(data, svc, next);
    onChange(key, value);
  };
  const addCustom = (svc: string) => {
    const v = customSkill[svc]?.trim();
    if (!v) return;
    const cur = keys.skillsRead(data, svc);
    if (!cur.includes(v)) {
      const { key, value } = keys.skillsWrite(data, svc, [...cur, v]);
      onChange(key, value);
    }
    setCustomSkill((p) => ({ ...p, [svc]: "" }));
  };

  return (
    <div className="space-y-3">
      <WorkerCard color={color} heading={heading}>
        {/* Identity grid */}
        <div className="grid gap-2 md:grid-cols-2">
          <Field label="Full Name *" value={data[keys.name] || ""} onChange={(v) => onChange(keys.name, v)} placeholder="e.g. Shilpa" />
          <Field label="Phone" value={data[keys.phone] || ""} onChange={(v) => onChange(keys.phone, v.replace(/\D/g, "").slice(0, 10))} placeholder="10 digits" type="tel" />
          <Field label="Aadhaar (12 digits)" value={data[keys.aadhaar] || ""} onChange={(v) => onChange(keys.aadhaar, v.replace(/\D/g, "").slice(0, 12))} />
          <Field label="Age" value={data[keys.age] ?? ""} onChange={(v) => onChange(keys.age, v)} type="number" />
          <SegGroup label="Gender" value={data[keys.gender] || keys.defaultGender} options={GENDERS} onChange={(v) => onChange(keys.gender, v)} />
          <Field label="Experience (yrs)" value={data[keys.experience] ?? ""} onChange={(v) => onChange(keys.experience, v)} type="number" />
        </div>

        {/* Languages */}
        <div className="space-y-1">
          <Label className="text-[11px]">Languages</Label>
          <div className="flex flex-wrap gap-1">
            {LANGS.map((l) => (
              <Badge key={l} variant={langs.includes(l) ? "default" : "outline"} className="cursor-pointer text-[10px]" onClick={() => toggleLang(l)}>
                {l}
              </Badge>
            ))}
          </div>
        </div>

        {/* Skills (per selected service) */}
        <div className="space-y-1.5">
          <Label className="text-[11px] font-semibold uppercase tracking-wide">Skills</Label>
          {selectedServices.length === 0 ? (
            <p className="rounded border border-dashed bg-muted/30 p-2 text-[11px] italic text-muted-foreground">
              Pick services in the <b>Shared</b> tab first, then assign skills here for this worker.
            </p>
          ) : (
            selectedServices.map((svc) => {
              const dbSkills = getSkillsForService(svc as any);
              const sel = keys.skillsRead(data, svc);
              const customs = sel.filter((s) => !dbSkills.includes(s));
              const all = [...dbSkills, ...customs];
              return (
                <div key={svc} className="space-y-1 rounded border bg-muted/20 p-1.5">
                  <p className="text-[10px] font-medium text-muted-foreground">{labelMap[svc] || svc}</p>
                  <div className="flex flex-wrap gap-1">
                    {all.length === 0 && <span className="text-[10px] italic text-muted-foreground">No skills yet — add one →</span>}
                    {all.map((sk) => (
                      <Badge key={sk} variant={sel.includes(sk) ? "default" : "outline"} className="cursor-pointer text-[10px]" onClick={() => toggleSkill(svc, sk)}>
                        {sk}
                      </Badge>
                    ))}
                  </div>
                  <div className="flex gap-1">
                    <Input
                      className="h-6 text-[11px]"
                      placeholder="+ custom skill"
                      value={customSkill[svc] || ""}
                      onChange={(e) => setCustomSkill((p) => ({ ...p, [svc]: e.target.value }))}
                      onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addCustom(svc))}
                    />
                    {customSkill[svc]?.trim() && (
                      <button type="button" className="text-[10px] font-medium text-primary" onClick={() => addCustom(svc)}>
                        Add
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Documents */}
        <div className="space-y-1.5">
          <Label className="text-[11px] font-semibold uppercase tracking-wide">Documents</Label>
          <div className="grid grid-cols-3 gap-2">
            <DocBtn docKey={`${keys.docPrefix}aadhaar_front`} label="Aadhaar Front" data={data} onChange={onChange} />
            <DocBtn docKey={`${keys.docPrefix}aadhaar_back`} label="Aadhaar Back" data={data} onChange={onChange} />
            <DocBtn docKey={keys.docPrefix === "" ? "maid_photo" : "partner_photo"} label="Photo" data={data} onChange={onChange} />
          </div>
        </div>
      </WorkerCard>
    </div>
  );
}

// ------------------- Shared panel — work prefs reusing global modules -------------------

function SharedPanel({
  data,
  onChange,
  selectedServices,
  setSelectedServices,
  primaryService,
  setPrimaryService,
}: Pick<Props, "data" | "onChange" | "selectedServices" | "setSelectedServices" | "primaryService" | "setPrimaryService">) {
  const workAreas: string[] = data.work_areas || [];
  const toggleArea = (a: string) =>
    onChange("work_areas", workAreas.includes(a) ? workAreas.filter((x) => x !== a) : [...workAreas, a]);

  return (
    <div className="space-y-3">
      {/* Services (shared) */}
      <Card className="space-y-2 p-3">
        <Label className="text-xs font-semibold uppercase tracking-wide text-primary">Services Couple Offers *</Label>
        <ServiceSelector selected={selectedServices as any} onChange={(v) => setSelectedServices(v as any)} />
        {selectedServices.length > 1 && (
          <PrimaryServiceSelector services={selectedServices as any} primaryService={primaryService} onPrimaryChange={setPrimaryService} />
        )}
        <p className="text-[10px] text-muted-foreground">
          Each worker assigns their own skills inside their own tab.
        </p>
      </Card>

      {/* Address + work area */}
      <Card className="space-y-2 p-3">
        <Label className="text-xs font-semibold uppercase tracking-wide text-primary">Location</Label>
        <Field label="Current Address *" value={data.current_address || ""} onChange={(v) => onChange("current_address", v)} placeholder="Where the couple stays" />
        <div className="space-y-1">
          <Label className="text-[11px]">Main Work Areas *</Label>
          <SmartCombobox fieldName="work_area" selected={workAreas} onToggle={toggleArea} placeholder="Add area…" />
        </div>
      </Card>

      {/* Work Type + Hours — REUSE GLOBAL MODULE */}
      <Card className="space-y-2 p-3">
        <Label className="text-xs font-semibold uppercase tracking-wide text-primary">Work Type & Hours</Label>
        <WorkTypeHoursSelector
          workType={data.work_type || ""}
          workHours={data.work_hours || ""}
          startTime={data.start_time || ""}
          endTime={data.end_time || ""}
          onWorkTypeChange={(v) => onChange("work_type", v)}
          onWorkHoursChange={(v) => onChange("work_hours", v)}
          onStartTimeChange={(v) => onChange("start_time", v)}
          onEndTimeChange={(v) => onChange("end_time", v)}
        />
      </Card>

      {/* Combined salary */}
      <Card className="space-y-2 p-3">
        <Label className="text-xs font-semibold uppercase tracking-wide text-primary">Combined Salary (₹)</Label>
        <SalaryRangeSelector
          workType={data.work_type || "full_time"}
          min={data.salary_min}
          max={data.salary_max}
          onChange={(min, max) => {
            onChange("salary_min", min);
            onChange("salary_max", max);
          }}
        />
        <p className="text-[10px] text-muted-foreground">Single combined package for both workers.</p>
      </Card>

      {/* Lead source */}
      <Card className="space-y-2 p-3">
        <Label className="text-xs font-semibold uppercase tracking-wide text-primary">Lead Source</Label>
        <LeadSourceSelector
          category="maid"
          value={data.lead_source || ""}
          detail={data.lead_source_detail || ""}
          onChange={(patch) => {
            if (patch.lead_source !== undefined) onChange("lead_source", patch.lead_source);
            if (patch.lead_source_detail !== undefined) onChange("lead_source_detail", patch.lead_source_detail);
          }}
        />
      </Card>

      {/* Notes */}
      <Card className="space-y-2 p-3">
        <Label className="text-xs font-semibold uppercase tracking-wide text-primary">Notes</Label>
        <textarea
          className="w-full rounded-md border border-input bg-background p-2 text-xs"
          rows={3}
          placeholder="Caller notes about the couple…"
          value={data.caller_notes || ""}
          onChange={(e) => onChange("caller_notes", e.target.value)}
        />
      </Card>
    </div>
  );
}

// ------------------- shared sub-components -------------------

function WorkerCard({ children, color, heading }: { children: React.ReactNode; color: "rose" | "blue"; heading: string }) {
  const ring = color === "rose" ? "border-pink-500/40" : "border-blue-500/40";
  const bg = color === "rose" ? "bg-pink-500/5" : "bg-blue-500/5";
  const dot = color === "rose" ? "text-pink-600 dark:text-pink-400" : "text-blue-600 dark:text-blue-400";
  const emoji = color === "rose" ? "👩" : "👨";
  return (
    <div className={`space-y-3 rounded-lg border-2 ${ring} ${bg} p-3`}>
      <div className={`flex items-center gap-1.5 border-b border-dashed border-border pb-1.5 text-[11px] font-bold uppercase tracking-wide ${dot}`}>
        <span className="text-base leading-none">{emoji}</span> {heading}
      </div>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

function Field({ label, value, onChange, placeholder, type }: { label: string; value: string | number; onChange: (v: string) => void; placeholder?: string; type?: string }) {
  return (
    <div className="space-y-1">
      <Label className="text-[11px]">{label}</Label>
      <Input className="h-8 text-xs" type={type || "text"} placeholder={placeholder} value={value as any} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function SegGroup({ label, value, options, onChange }: { label: string; value: string; options: { v: string; l: string }[]; onChange: (v: string) => void }) {
  return (
    <div className="space-y-1">
      <Label className="text-[11px]">{label}</Label>
      <div className="flex gap-1">
        {options.map((o) => (
          <button
            key={o.v}
            type="button"
            onClick={() => onChange(o.v)}
            className={`flex-1 rounded border px-2 py-1 text-[11px] ${
              value === o.v ? "border-primary bg-primary/10 font-medium text-primary" : "border-border hover:bg-muted"
            }`}
          >
            {o.l}
          </button>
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
      <button
        type="button"
        onClick={() => ref.current?.click()}
        className="flex h-20 w-full flex-col items-center justify-center rounded-md border-2 border-dashed border-border bg-muted/50 hover:border-primary"
      >
        {preview ? (
          <img src={preview} alt={label} className="h-full w-full rounded-md object-cover" />
        ) : (
          <>
            <Upload className="h-4 w-4 text-muted-foreground" />
            <span className="mt-1 text-[10px] text-muted-foreground">{label}</span>
          </>
        )}
      </button>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            onChange(`${docKey}_file`, f);
            onChange(`${docKey}_preview`, URL.createObjectURL(f));
          }
        }}
      />
    </div>
  );
}

// ------------------- single-screen validation -------------------

export function coupleStepError(_step: number, data: Record<string, any>, selectedServices: ServiceType[]): string | null {
  const isValidPhone = (p: string) => /^\d{10}$/.test((p || "").replace(/\s/g, ""));

  // Worker A
  if (!data.name?.trim()) return "Worker A: enter name";
  if (!isValidPhone(data.phone)) return "Worker A: phone must be 10 digits";

  // Worker B
  if (!data.partner_name?.trim()) return "Worker B: enter name";

  // Shared services
  if (selectedServices.length === 0) return "Shared: pick at least one service the couple offers";

  // Per-worker skills
  const aMissing = selectedServices.filter((s) => !((data[`skills_${s}`] || []).length > 0));
  if (aMissing.length > 0) return `Worker A: pick at least 1 skill per service`;
  const bSkills = data.partner_skills_detailed || {};
  const bMissing = selectedServices.filter((s) => !((bSkills[s] || []).length > 0));
  if (bMissing.length > 0) return `Worker B: pick at least 1 skill per service`;

  // Shared work prefs
  if (!data.work_type) return "Shared: select work type";
  if (!data.work_hours && data.work_type !== "live_in") return "Shared: select hours";
  if (!data.current_address?.trim()) return "Shared: enter current address";
  if (!(data.work_areas?.length > 0)) return "Shared: add at least one work area";

  return null;
}
