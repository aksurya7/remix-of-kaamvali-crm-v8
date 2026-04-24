// CoupleWizard — mirrors the SAME 5-step single flow with per-step Worker A/B tabs.
//
// Layout per step:
//   Step 1 Identity     → Tabs [Worker A | Worker B]   (each: name/phone/aadhaar/age/gender)
//   Step 2 Service&Sal  → Shared services + work + salary, then Tabs [A skills | B skills]
//   Step 3 Availability → Shared (couple-level availability)
//   Step 4 More Details → Tabs [A | B] personal info + Shared address block
//   Step 5 Documents    → Tabs [A | B] documents + Shared languages/pets/experience
//
// Storage:
//   Worker A → main columns (name, phone, age, gender, aadhaar_number, skills_*, ...)
//   Worker B → partner_*    (partner_name, partner_phone, partner_age, partner_gender,
//                            partner_aadhaar_number, partner_skills_detailed, ...)
//
// Reuses existing modules: ServiceSelector, PrimaryServiceSelector, SalaryRangeSelector,
// LeadSourceSelector, SmartCombobox, AddressBlock, CommunitySelect, DOBAgeInput,
// MaritalStatusSelector, useSkills, useServiceCategories, useReligions.

import { useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Upload, Camera, Plus, X } from "lucide-react";
import { useSkills } from "@/hooks/useSkills";
import { useServiceCategories } from "@/hooks/useServiceCategories";
import { useReligions } from "@/hooks/useGlobalData";
import ServiceSelector from "@/components/shared/ServiceSelector";
import PrimaryServiceSelector from "@/components/shared/PrimaryServiceSelector";
import SalaryRangeSelector from "@/components/shared/SalaryRangeSelector";
import LeadSourceSelector from "@/components/shared/LeadSourceSelector";
import SmartCombobox from "@/components/SmartCombobox";
import AddressBlock from "@/components/shared/AddressBlock";
import CommunitySelect from "@/components/shared/CommunitySelect";
import DOBAgeInput from "@/components/shared/DOBAgeInput";
import MaritalStatusSelector from "@/components/shared/MaritalStatusSelector";
import Step3Availability from "@/components/registration/Step3Availability";
import { LANGUAGES, LANGUAGE_PROFICIENCY } from "@/data/serviceSkills";
import { ServiceType } from "@/types/maid";

const PETS = ["Dog", "Cat", "Bird", "Fish", "Rabbit", "Hamster", "Other"];
const GENDERS = [{ v: "female", l: "Female" }, { v: "male", l: "Male" }];

// Couple uses the SAME 5-step labels as single
export const COUPLE_STEPS = ["Identity", "Service & Salary", "Availability", "More Details", "Documents"];

interface Props {
  step: number;
  data: Record<string, any>;
  onChange: (key: string, value: any) => void;
  selectedServices: ServiceType[];
  setSelectedServices: (s: ServiceType[]) => void;
  primaryService: string;
  setPrimaryService: (s: string) => void;
}

// Per-step validation helper exported for Register.tsx
export function coupleStepError(
  step: number,
  data: Record<string, any>,
  selectedServices: ServiceType[]
): string | null {
  const isValidPhone = (p: string) => /^\d{10}$/.test((p || "").replace(/\s/g, ""));
  switch (step) {
    case 0:
      if (!data.name?.trim()) return "Worker A: enter name";
      if (!data.phone) return "Worker A: enter phone";
      if (!isValidPhone(data.phone)) return "Worker A: phone must be 10 digits";
      if (!data.partner_name?.trim()) return "Worker B: enter name";
      if (!data.partner_phone) return "Worker B: enter phone";
      if (!isValidPhone(data.partner_phone)) return "Worker B: phone must be 10 digits";
      return null;
    case 1: {
      if (selectedServices.length === 0) return "Shared: select at least one service";
      if (!data.work_type) return "Shared: select work type";
      if (!data.work_hours) return "Shared: select work hours";
      if (!(data.work_areas?.length > 0)) return "Shared: enter main work area";
      const aMissing = selectedServices.filter((s) => !(data[`skills_${s}`]?.length > 0));
      if (aMissing.length > 0) return "Worker A: pick at least 1 skill per service";
      const partnerMap = data.partner_skills_detailed || {};
      const bMissing = selectedServices.filter((s) => !(partnerMap[s]?.length > 0));
      if (bMissing.length > 0) return "Worker B: pick at least 1 skill per service";
      return null;
    }
    case 2:
    case 3:
    case 4:
      return null;
    default:
      return null;
  }
}

export default function CoupleWizard(props: Props) {
  const { step } = props;
  return (
    <div className="space-y-3">
      <div className="rounded-md border border-primary/30 bg-primary/5 p-2.5 text-[11px] text-primary">
        👫 Couple Registration — same 5-step flow as Single. Each step has Worker A / Worker B tabs where applicable.
      </div>

      {step === 0 && <CoupleStep1 {...props} />}
      {step === 1 && <CoupleStep2 {...props} />}
      {step === 2 && <CoupleStep3 {...props} />}
      {step === 3 && <CoupleStep4 {...props} />}
      {step === 4 && <CoupleStep5 {...props} />}
    </div>
  );
}

/* ============================================================================
 * STEP 1 — Identity (Tabs A | B)
 * ============================================================================ */

function CoupleStep1({ data, onChange }: Props) {
  return (
    <ABTabs aLabel={data.name} bLabel={data.partner_name}>
      <IdentityCard
        color="rose"
        emoji="👩"
        heading="Worker A — Identity"
        nameKey="name"
        phoneKey="phone"
        aadhaarKey="aadhaar_number"
        ageKey="age"
        genderKey="gender"
        defaultGender="female"
        data={data}
        onChange={onChange}
      />
      <IdentityCard
        color="blue"
        emoji="👨"
        heading="Worker B — Identity"
        nameKey="partner_name"
        phoneKey="partner_phone"
        aadhaarKey="partner_aadhaar_number"
        ageKey="partner_age"
        genderKey="partner_gender"
        defaultGender="male"
        data={data}
        onChange={onChange}
      />
    </ABTabs>
  );
}

function IdentityCard(p: {
  color: "rose" | "blue"; emoji: string; heading: string;
  nameKey: string; phoneKey: string; aadhaarKey: string; ageKey: string; genderKey: string;
  defaultGender: string;
  data: any; onChange: (k: string, v: any) => void;
}) {
  return (
    <WorkerCard color={p.color} emoji={p.emoji} heading={p.heading}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2 space-y-1.5">
          <Label className="text-xs">Full Name *</Label>
          <Input value={p.data[p.nameKey] || ""} onChange={(e) => p.onChange(p.nameKey, e.target.value)} placeholder="Enter full name" />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Phone *</Label>
          <Input type="tel" placeholder="10 digits" value={p.data[p.phoneKey] || ""}
            onChange={(e) => p.onChange(p.phoneKey, e.target.value.replace(/\D/g, "").slice(0, 10))} />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Aadhaar (12 digits)</Label>
          <Input value={p.data[p.aadhaarKey] || ""}
            onChange={(e) => p.onChange(p.aadhaarKey, e.target.value.replace(/\D/g, "").slice(0, 12))} />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Age</Label>
          <Input type="number" value={p.data[p.ageKey] ?? ""} onChange={(e) => p.onChange(p.ageKey, e.target.value)} />
        </div>
        <SegGroup
          label="Gender"
          value={p.data[p.genderKey] || p.defaultGender}
          options={GENDERS}
          onChange={(v) => p.onChange(p.genderKey, v)}
        />
      </div>
    </WorkerCard>
  );
}

/* ============================================================================
 * STEP 2 — Services + Work + Salary (shared) + Skills (Tabs A | B)
 * ============================================================================ */

function CoupleStep2({ data, onChange, selectedServices, setSelectedServices, primaryService, setPrimaryService }: Props) {
  const workAreas: string[] = data.work_areas || [];
  const toggleArea = (a: string) =>
    onChange("work_areas", workAreas.includes(a) ? workAreas.filter((x) => x !== a) : [...workAreas, a]);

  return (
    <div className="space-y-3">
      {/* SHARED — services, work, salary, location */}
      <div className="rounded-lg border border-border bg-card p-3 space-y-3">
        <Label className="text-xs font-semibold uppercase tracking-wide text-primary">Shared — Services & Work</Label>
        <ServiceSelector selected={selectedServices} onChange={setSelectedServices} variant="cards" label="Services Couple Offers *" />
        {selectedServices.length > 1 && (
          <PrimaryServiceSelector services={selectedServices} primaryService={primaryService} onPrimaryChange={setPrimaryService} />
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label className="text-xs">Preferred Work Type *</Label>
            <Select value={data.work_type || ""} onValueChange={(v) => onChange("work_type", v)}>
              <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="full_time">Full Time</SelectItem>
                <SelectItem value="part_time">Part Time</SelectItem>
                <SelectItem value="live_in">Live In</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Work Hours *</Label>
            <Select value={data.work_hours || ""} onValueChange={(v) => onChange("work_hours", v)}>
              <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
              <SelectContent>
                {["1","2","3","4","5","6","7","8","10","12","24"].map((h) => (
                  <SelectItem key={h} value={h}>{h === "24" ? "24 Hrs (Live-in)" : `${h} Hrs`}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div>
          <Label className="text-xs">Combined Salary (₹)</Label>
          <SalaryRangeSelector
            workType={data.work_type || "full_time"}
            min={data.salary_min}
            max={data.salary_max}
            onChange={(min, max) => {
              onChange("salary_min", min);
              onChange("salary_max", max);
              if (max != null) onChange("salary_expectation", max);
            }}
          />
          <p className="mt-1 text-[10px] text-muted-foreground">Single combined package for both workers.</p>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs">Main Work Area *</Label>
          <SmartCombobox fieldName="location" selected={workAreas} onToggle={toggleArea} placeholder="Search or type area…" allowCustom />
        </div>

        <LeadSourceSelector
          category="maid"
          value={data.lead_source}
          detail={data.lead_source_detail}
          onChange={(patch) => Object.entries(patch).forEach(([k, v]) => onChange(k, v))}
        />
      </div>

      {/* PER-WORKER SKILLS — Tabs */}
      {selectedServices.length === 0 ? (
        <p className="rounded border border-dashed bg-muted/30 p-2 text-[11px] italic text-muted-foreground">
          Pick services above first, then assign skills per worker.
        </p>
      ) : (
        <ABTabs aLabel={data.name} bLabel={data.partner_name}>
          <SkillsCard
            color="rose" emoji="👩" heading="Worker A — Skills"
            services={selectedServices}
            read={(svc) => data[`skills_${svc}`] || []}
            write={(svc, value) => onChange(`skills_${svc}`, value)}
          />
          <SkillsCard
            color="blue" emoji="👨" heading="Worker B — Skills"
            services={selectedServices}
            read={(svc) => (data.partner_skills_detailed || {})[svc] || []}
            write={(svc, value) =>
              onChange("partner_skills_detailed", { ...(data.partner_skills_detailed || {}), [svc]: value })
            }
          />
        </ABTabs>
      )}
    </div>
  );
}

function SkillsCard({
  color, emoji, heading, services, read, write,
}: {
  color: "rose" | "blue"; emoji: string; heading: string;
  services: ServiceType[];
  read: (svc: string) => string[];
  write: (svc: string, value: string[]) => void;
}) {
  const { getSkillsForService } = useSkills();
  const { labelMap } = useServiceCategories();
  const [customSkill, setCustomSkill] = useState<Record<string, string>>({});

  const toggle = (svc: string, sk: string) => {
    const cur = read(svc);
    write(svc, cur.includes(sk) ? cur.filter((x) => x !== sk) : [...cur, sk]);
  };
  const addCustom = (svc: string) => {
    const v = customSkill[svc]?.trim();
    if (!v) return;
    const cur = read(svc);
    if (!cur.includes(v)) write(svc, [...cur, v]);
    setCustomSkill((p) => ({ ...p, [svc]: "" }));
  };

  return (
    <WorkerCard color={color} emoji={emoji} heading={heading}>
      {services.map((svc) => {
        const dbSkills = getSkillsForService(svc as any);
        const sel = read(svc);
        const customs = sel.filter((s) => !dbSkills.includes(s));
        const all = [...dbSkills, ...customs];
        return (
          <div key={svc} className="space-y-1 rounded border bg-muted/20 p-1.5">
            <p className="text-[10px] font-medium text-muted-foreground">{labelMap[svc] || svc}</p>
            <div className="flex flex-wrap gap-1">
              {all.length === 0 && <span className="text-[10px] italic text-muted-foreground">No skills yet — add one →</span>}
              {all.map((sk) => (
                <Badge key={sk} variant={sel.includes(sk) ? "default" : "outline"} className="cursor-pointer text-[10px]" onClick={() => toggle(svc, sk)}>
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
      })}
    </WorkerCard>
  );
}

/* ============================================================================
 * STEP 3 — Availability (shared, couple-level — reuse single component)
 * ============================================================================ */

function CoupleStep3({ data, onChange }: Props) {
  return (
    <div className="space-y-3">
      <p className="text-[11px] text-muted-foreground italic">Availability is shared at couple level.</p>
      <Step3Availability data={data} onChange={onChange} />
    </div>
  );
}

/* ============================================================================
 * STEP 4 — More Details (Tabs A | B for personal) + Shared address
 * ============================================================================ */

function CoupleStep4({ data, onChange }: Props) {
  return (
    <div className="space-y-3">
      <ABTabs aLabel={data.name} bLabel={data.partner_name}>
        <PersonalCard
          color="rose" emoji="👩" heading="Worker A — Personal"
          dobKey="date_of_birth" ageKey="age" religionKey="religion" communityKey="community"
          nativeKey="native_place" maritalKey="marital_status" anniversaryKey="marriage_anniversary"
          divorceKey="divorce_notes" altPhoneKey="alt_phone" emailKey="email" notesKey="caller_notes"
          data={data} onChange={onChange}
        />
        <PersonalCard
          color="blue" emoji="👨" heading="Worker B — Personal"
          dobKey="partner_date_of_birth" ageKey="partner_age" religionKey="partner_religion" communityKey="partner_community"
          nativeKey="partner_native_place" maritalKey="partner_marital_status" anniversaryKey="partner_marriage_anniversary"
          divorceKey="partner_divorce_notes" altPhoneKey="partner_alt_phone" emailKey="partner_email" notesKey="partner_notes"
          data={data} onChange={onChange}
        />
      </ABTabs>

      {/* SHARED address */}
      <div className="rounded-lg border border-border bg-card p-3 space-y-2">
        <Label className="text-xs font-semibold uppercase tracking-wide text-primary">Shared — Current Residence</Label>
        <AddressBlock data={data} onChange={onChange} legacyField="current_address" />
      </div>
    </div>
  );
}

function PersonalCard(p: {
  color: "rose" | "blue"; emoji: string; heading: string;
  dobKey: string; ageKey: string; religionKey: string; communityKey: string;
  nativeKey: string; maritalKey: string; anniversaryKey: string; divorceKey: string;
  altPhoneKey: string; emailKey: string; notesKey: string;
  data: any; onChange: (k: string, v: any) => void;
}) {
  const { religions } = useReligions();
  return (
    <WorkerCard color={p.color} emoji={p.emoji} heading={p.heading}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label className="text-xs">Alt Phone</Label>
          <Input type="tel" value={p.data[p.altPhoneKey] || ""} onChange={(e) => p.onChange(p.altPhoneKey, e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Email</Label>
          <Input type="email" value={p.data[p.emailKey] || ""} onChange={(e) => p.onChange(p.emailKey, e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <DOBAgeInput
            dob={p.data[p.dobKey]}
            age={p.data[p.ageKey]}
            onChange={(patch) => {
              if ("date_of_birth" in patch) p.onChange(p.dobKey, patch.date_of_birth);
              if ("age" in patch) p.onChange(p.ageKey, patch.age);
            }}
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Religion</Label>
          <Select value={p.data[p.religionKey] || ""} onValueChange={(v) => p.onChange(p.religionKey, v)}>
            <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
            <SelectContent>
              {religions.map((r) => <SelectItem key={r.id} value={r.name}>{r.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Community</Label>
          <CommunitySelect religion={p.data[p.religionKey] || ""} value={p.data[p.communityKey] || ""} onChange={(v) => p.onChange(p.communityKey, v)} />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label className="text-xs">Native Place</Label>
          <SmartCombobox
            fieldName="native_place"
            selected={p.data[p.nativeKey] ? [p.data[p.nativeKey]] : []}
            onToggle={(v) => p.onChange(p.nativeKey, p.data[p.nativeKey] === v ? "" : v)}
            placeholder="Native place…"
            allowCustom
          />
        </div>
        <div className="sm:col-span-2">
          <MaritalStatusSelector
            status={p.data[p.maritalKey]}
            anniversary={p.data[p.anniversaryKey]}
            divorceNotes={p.data[p.divorceKey]}
            onChange={(patch) => {
              if ("marital_status" in patch) p.onChange(p.maritalKey, patch.marital_status);
              if ("marriage_anniversary" in patch) p.onChange(p.anniversaryKey, patch.marriage_anniversary);
              if ("divorce_notes" in patch) p.onChange(p.divorceKey, patch.divorce_notes);
            }}
          />
        </div>
        <div className="sm:col-span-2 space-y-1.5">
          <Label className="text-xs">Notes</Label>
          <Textarea rows={2} value={p.data[p.notesKey] || ""} onChange={(e) => p.onChange(p.notesKey, e.target.value)} />
        </div>
      </div>
    </WorkerCard>
  );
}

/* ============================================================================
 * STEP 5 — Documents (Tabs A | B) + Shared languages/pets/experience
 * ============================================================================ */

function CoupleStep5({ data, onChange }: Props) {
  return (
    <div className="space-y-3">
      <ABTabs aLabel={data.name} bLabel={data.partner_name}>
        <DocsCard
          color="rose" emoji="👩" heading="Worker A — Documents"
          aadhaarFront="aadhaar_front" aadhaarBack="aadhaar_back" photo="maid_photo"
          languagesKey="languages" experienceKey="experience_years"
          data={data} onChange={onChange}
        />
        <DocsCard
          color="blue" emoji="👨" heading="Worker B — Documents"
          aadhaarFront="partner_aadhaar_front" aadhaarBack="partner_aadhaar_back" photo="partner_photo"
          languagesKey="partner_languages" experienceKey="partner_experience_years"
          data={data} onChange={onChange}
        />
      </ABTabs>

      {/* Shared pet-friendly */}
      <div className="rounded-lg border border-border bg-card p-3 space-y-2">
        <div className="flex items-center justify-between">
          <Label className="text-xs">🐾 Couple Pet Friendly?</Label>
          <Switch checked={data.pet_friendly || false} onCheckedChange={(v) => onChange("pet_friendly", v)} />
        </div>
        {data.pet_friendly && (
          <div className="flex flex-wrap gap-1">
            {PETS.map((p) => {
              const cur: string[] = data.pet_types_handled || [];
              const has = cur.includes(p);
              return (
                <Badge key={p} variant={has ? "default" : "outline"} className="cursor-pointer text-[10px]"
                  onClick={() => onChange("pet_types_handled", has ? cur.filter((x) => x !== p) : [...cur, p])}>
                  {p}
                </Badge>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function DocsCard(p: {
  color: "rose" | "blue"; emoji: string; heading: string;
  aadhaarFront: string; aadhaarBack: string; photo: string;
  languagesKey: string; experienceKey: string;
  data: any; onChange: (k: string, v: any) => void;
}) {
  const langs: string[] = p.data[p.languagesKey] || [];
  const [customLang, setCustomLang] = useState("");
  const toggleLang = (l: string) =>
    p.onChange(p.languagesKey, langs.includes(l) ? langs.filter((x) => x !== l) : [...langs, l]);

  return (
    <WorkerCard color={p.color} emoji={p.emoji} heading={p.heading}>
      {/* Documents */}
      <div className="space-y-1.5">
        <Label className="text-[11px] font-semibold uppercase tracking-wide">Documents</Label>
        <div className="grid grid-cols-3 gap-2">
          <DocBtn docKey={p.aadhaarFront} label="Aadhaar Front" data={p.data} onChange={p.onChange} />
          <DocBtn docKey={p.aadhaarBack} label="Aadhaar Back" data={p.data} onChange={p.onChange} />
          <DocBtn docKey={p.photo} label="Photo" data={p.data} onChange={p.onChange} />
        </div>
      </div>

      {/* Languages */}
      <div className="space-y-1.5">
        <Label className="text-[11px] font-semibold uppercase tracking-wide">Languages</Label>
        <div className="flex flex-wrap gap-1">
          {LANGUAGES.map((l) => (
            <Badge key={l} variant={langs.includes(l) ? "default" : "outline"} className="cursor-pointer text-[10px]" onClick={() => toggleLang(l)}>
              {l}
            </Badge>
          ))}
        </div>
        <div className="flex gap-1">
          <Input className="h-6 text-[11px]" placeholder="+ custom language" value={customLang} onChange={(e) => setCustomLang(e.target.value)} />
          {customLang.trim() && (
            <button type="button" className="text-[10px] font-medium text-primary"
              onClick={() => { if (!langs.includes(customLang.trim())) p.onChange(p.languagesKey, [...langs, customLang.trim()]); setCustomLang(""); }}>
              Add
            </button>
          )}
        </div>
      </div>

      {/* Experience */}
      <div className="space-y-1.5">
        <Label className="text-[11px] font-semibold uppercase tracking-wide">Experience (yrs)</Label>
        <Input type="number" value={p.data[p.experienceKey] ?? ""} onChange={(e) => p.onChange(p.experienceKey, e.target.value)} />
      </div>
    </WorkerCard>
  );
}

/* ============================================================================
 * Reusable building blocks
 * ============================================================================ */

function ABTabs({ children, aLabel, bLabel }: { children: [React.ReactNode, React.ReactNode]; aLabel?: string; bLabel?: string }) {
  return (
    <Tabs defaultValue="a" className="w-full">
      <TabsList className="grid w-full grid-cols-2">
        <TabsTrigger value="a" className="data-[state=active]:bg-pink-500/15 data-[state=active]:text-pink-700 dark:data-[state=active]:text-pink-300">
          👩 Worker A {aLabel ? `· ${aLabel}` : ""}
        </TabsTrigger>
        <TabsTrigger value="b" className="data-[state=active]:bg-blue-500/15 data-[state=active]:text-blue-700 dark:data-[state=active]:text-blue-300">
          👨 Worker B {bLabel ? `· ${bLabel}` : ""}
        </TabsTrigger>
      </TabsList>
      <TabsContent value="a" className="mt-3">{children[0]}</TabsContent>
      <TabsContent value="b" className="mt-3">{children[1]}</TabsContent>
    </Tabs>
  );
}

function WorkerCard({ children, color, emoji, heading }: { children: React.ReactNode; color: "rose" | "blue"; emoji: string; heading: string }) {
  const ring = color === "rose" ? "border-pink-500/40" : "border-blue-500/40";
  const bg = color === "rose" ? "bg-pink-500/5" : "bg-blue-500/5";
  const dot = color === "rose" ? "text-pink-600 dark:text-pink-400" : "text-blue-600 dark:text-blue-400";
  return (
    <div className={`space-y-3 rounded-lg border-2 ${ring} ${bg} p-3`}>
      <div className={`flex items-center gap-1.5 border-b border-dashed border-border pb-1.5 text-[11px] font-bold uppercase tracking-wide ${dot}`}>
        <span className="text-base leading-none">{emoji}</span> {heading}
      </div>
      <div className="space-y-3">{children}</div>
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
            className={`rounded border px-2 py-1 text-[11px] transition ${value === o.v ? "border-primary bg-primary/10 font-medium text-primary" : "border-input bg-background text-muted-foreground hover:bg-muted"}`}>
            {o.l}
          </button>
        ))}
      </div>
    </div>
  );
}

function DocBtn({ docKey, label, data, onChange }: { docKey: string; label: string; data: Record<string, any>; onChange: (k: string, v: any) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const preview = data[`${docKey}_preview`];
  return (
    <div>
      <button type="button" onClick={() => ref.current?.click()}
        className="flex h-20 w-full flex-col items-center justify-center rounded-md border-2 border-dashed border-border bg-muted/50 hover:border-primary">
        {preview ? <img src={preview} alt={label} className="h-full w-full rounded-md object-cover" />
          : <><Upload className="h-4 w-4 text-muted-foreground" /><span className="mt-1 text-[10px] text-muted-foreground">{label}</span></>}
      </button>
      <input ref={ref} type="file" accept="image/*" className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) { onChange(`${docKey}_file`, f); onChange(`${docKey}_preview`, URL.createObjectURL(f)); } }} />
    </div>
  );
}
