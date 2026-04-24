import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { User, Users, Heart, UserCircle2 } from "lucide-react";
import { useState } from "react";
import { useSkills } from "@/hooks/useSkills";
import { useServiceCategories } from "@/hooks/useServiceCategories";
import { ServiceType } from "@/types/maid";
import { workerLabel } from "@/lib/coupleDisplay";

interface Props {
  data: Record<string, any>;
  onChange: (key: string, value: any) => void;
  /** Services already chosen — partner skills mirror these. */
  selectedServices?: ServiceType[];
}

const WORKER_TYPES = [
  { value: "single_female", label: "Single Female", icon: User },
  { value: "single_male", label: "Single Male", icon: User },
  { value: "couple", label: "Couple", icon: Heart },
];

const LANGUAGE_OPTIONS = ["Hindi", "English", "Marathi", "Bengali", "Tamil", "Telugu", "Kannada", "Malayalam", "Gujarati", "Punjabi", "Odia", "Other"];
const PARTNER_GENDERS = [
  { v: "male", l: "Male" },
  { v: "female", l: "Female" },
];

export default function WorkerTypeBlock({ data, onChange, selectedServices = [] }: Props) {
  const workerType = data.worker_type || "single_female";
  const isCouple = workerType === "couple";
  const { getSkillsForService } = useSkills();
  const { labelMap } = useServiceCategories();
  const [customSkill, setCustomSkill] = useState<Record<string, string>>({});

  const partnerSkillsDetailed: Record<string, string[]> = data.partner_skills_detailed || {};
  const partnerLangs: string[] = data.partner_languages || [];
  const partnerLabel = workerLabel(data.partner_name, "B");

  const togglePartnerSkill = (svc: string, sk: string) => {
    const cur = partnerSkillsDetailed[svc] || [];
    const next = cur.includes(sk) ? cur.filter((x) => x !== sk) : [...cur, sk];
    onChange("partner_skills_detailed", { ...partnerSkillsDetailed, [svc]: next });
  };

  const addCustomPartnerSkill = (svc: string) => {
    const v = customSkill[svc]?.trim();
    if (!v) return;
    const cur = partnerSkillsDetailed[svc] || [];
    if (!cur.includes(v)) onChange("partner_skills_detailed", { ...partnerSkillsDetailed, [svc]: [...cur, v] });
    setCustomSkill((p) => ({ ...p, [svc]: "" }));
  };

  const togglePartnerLang = (l: string) => {
    const next = partnerLangs.includes(l) ? partnerLangs.filter((x) => x !== l) : [...partnerLangs, l];
    onChange("partner_languages", next);
  };

  return (
    <div className="space-y-2 rounded-md border bg-muted/30 p-2.5">
      {/* Worker Type chips */}
      <div className="flex items-center gap-1.5">
        <Users className="h-3.5 w-3.5 text-primary" />
        <Label className="text-xs font-semibold">Worker Type *</Label>
        <span className="text-[10px] text-muted-foreground">(replaces gender)</span>
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {WORKER_TYPES.map((wt) => {
          const Icon = wt.icon;
          const active = workerType === wt.value;
          return (
            <button
              key={wt.value}
              type="button"
              onClick={() => onChange("worker_type", wt.value)}
              className={`flex flex-col items-center gap-1 rounded-md border p-2 text-[11px] transition ${
                active ? "border-primary bg-primary/10 font-medium text-primary" : "border-border hover:bg-muted"
              }`}
            >
              <Icon className="h-4 w-4" />
              {wt.label}
            </button>
          );
        })}
      </div>

      {isCouple && (
        <>
          {/* Shared Couple toggle */}
          <div className="mt-2 flex items-center justify-between gap-2 rounded-md border bg-background px-2 py-1.5">
            <Label className="text-[11px]">Both Live-in</Label>
            <Switch checked={!!data.both_live_in} onCheckedChange={(v) => onChange("both_live_in", v)} />
          </div>

          {/* Worker B (Partner) Card — clear visual split */}
          <div className="mt-2 space-y-2 rounded-md border-2 border-primary/40 bg-background p-2.5">
            <div className="flex items-center gap-1.5 border-b border-dashed border-border pb-1.5">
              <UserCircle2 className="h-4 w-4 text-primary" />
              <p className="text-[11px] font-bold uppercase tracking-wide text-primary">
                👨 Worker B — {partnerLabel}
              </p>
            </div>

            {/* Identity row */}
            <div className="grid gap-2 sm:grid-cols-3">
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-[11px]">Partner Name *</Label>
                <Input className="h-8 text-xs" placeholder="Full name" value={data.partner_name || ""}
                  onChange={(e) => onChange("partner_name", e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]">Age</Label>
                <Input className="h-8 text-xs" type="number" placeholder="Age" value={data.partner_age || ""}
                  onChange={(e) => onChange("partner_age", e.target.value)} />
              </div>

              <div className="space-y-1">
                <Label className="text-[11px]">Gender</Label>
                <div className="flex gap-1">
                  {PARTNER_GENDERS.map((g) => (
                    <button key={g.v} type="button"
                      onClick={() => onChange("partner_gender", g.v)}
                      className={`flex-1 rounded border px-2 py-1 text-[11px] transition ${
                        data.partner_gender === g.v ? "border-primary bg-primary/10 font-medium text-primary" : "border-border hover:bg-muted"
                      }`}>
                      {g.l}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]">Phone (optional)</Label>
                <Input className="h-8 text-xs" type="tel" placeholder="10 digits" value={data.partner_phone || ""}
                  onChange={(e) => onChange("partner_phone", e.target.value.replace(/\D/g, "").slice(0, 10))} />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]">Experience (yrs)</Label>
                <Input className="h-8 text-xs" type="number" placeholder="0" value={data.partner_experience_years || ""}
                  onChange={(e) => onChange("partner_experience_years", e.target.value)} />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <Label className="text-[11px]">Aadhaar (optional)</Label>
                <Input className="h-8 text-xs" placeholder="12 digits" value={data.partner_aadhaar_number || ""}
                  onChange={(e) => onChange("partner_aadhaar_number", e.target.value.replace(/\D/g, "").slice(0, 12))} />
              </div>
              <div className="flex items-center justify-between gap-2 rounded-md border bg-muted/30 px-2 py-1.5">
                <Label className="text-[11px]">Driving License</Label>
                <Switch checked={!!data.partner_driving_license} onCheckedChange={(v) => onChange("partner_driving_license", v)} />
              </div>
            </div>

            {/* Partner Skills — same engine as primary */}
            {selectedServices.length > 0 ? (
              <div className="space-y-1.5">
                <Label className="text-[11px] font-medium">Skills of {partnerLabel} (per service)</Label>
                {selectedServices.map((svc) => {
                  const dbSkills = getSkillsForService(svc as any);
                  const selected = partnerSkillsDetailed[svc] || [];
                  const customs = selected.filter((s) => !dbSkills.includes(s));
                  const all = [...dbSkills, ...customs];
                  return (
                    <div key={svc} className="space-y-1 rounded border bg-muted/20 p-1.5">
                      <p className="text-[10px] font-medium text-muted-foreground">{labelMap[svc] || svc}</p>
                      <div className="flex flex-wrap gap-1">
                        {all.length === 0 && <span className="text-[10px] italic text-muted-foreground">Add custom →</span>}
                        {all.map((sk) => (
                          <Badge key={sk} variant={selected.includes(sk) ? "default" : "outline"}
                            className="cursor-pointer text-[10px]" onClick={() => togglePartnerSkill(svc, sk)}>
                            {sk}
                          </Badge>
                        ))}
                      </div>
                      <div className="flex gap-1">
                        <Input className="h-6 text-[11px]" placeholder="+ custom" value={customSkill[svc] || ""}
                          onChange={(e) => setCustomSkill((p) => ({ ...p, [svc]: e.target.value }))} />
                        {customSkill[svc]?.trim() && (
                          <button type="button" className="text-[10px] font-medium text-primary"
                            onClick={() => addCustomPartnerSkill(svc)}>Add</button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-[10px] italic text-muted-foreground">Pick services in Step 2 — partner skills mirror them.</p>
            )}

            {/* Partner Languages */}
            <div className="space-y-1">
              <Label className="text-[11px] font-medium">Languages of {partnerLabel}</Label>
              <div className="flex flex-wrap gap-1">
                {LANGUAGE_OPTIONS.map((l) => (
                  <Badge key={l} variant={partnerLangs.includes(l) ? "default" : "outline"}
                    className="cursor-pointer text-[10px]" onClick={() => togglePartnerLang(l)}>
                    {l}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
