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

          {/* Worker B identity/skills/languages handled by Couple tabs in subsequent steps — no duplicate block here */}
        </>
      )}
    </div>
  );
}
