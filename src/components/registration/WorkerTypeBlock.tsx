import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { User, Users, Heart } from "lucide-react";

interface Props {
  data: Record<string, any>;
  onChange: (key: string, value: any) => void;
}

const WORKER_TYPES = [
  { value: "single_female", label: "Single Female", icon: User },
  { value: "single_male", label: "Single Male", icon: User },
  { value: "couple", label: "Couple", icon: Heart },
];

const PARTNER_SKILLS = ["Driver", "Gardening", "Watchman", "Cook", "Cleaning", "Caretaker", "Other"];

export default function WorkerTypeBlock({ data, onChange }: Props) {
  const workerType = data.worker_type || "single_female";
  const isCouple = workerType === "couple";
  const partnerSkills: string[] = data.partner_skills || [];

  const togglePartnerSkill = (skill: string) => {
    const next = partnerSkills.includes(skill)
      ? partnerSkills.filter((s) => s !== skill)
      : [...partnerSkills, skill];
    onChange("partner_skills", next);
  };

  return (
    <div className="space-y-2 rounded-md border bg-muted/30 p-2.5">
      <div className="flex items-center gap-1.5">
        <Users className="h-3.5 w-3.5 text-primary" />
        <Label className="text-xs font-semibold">Worker Type *</Label>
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
        <div className="mt-2 space-y-2 rounded-md border border-primary/30 bg-background p-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">Partner Details</p>
          <div className="grid gap-2 sm:grid-cols-3">
            <div className="space-y-1 sm:col-span-2">
              <Label className="text-[11px]">Partner Name</Label>
              <Input
                className="h-8 text-xs"
                placeholder="Full name"
                value={data.partner_name || ""}
                onChange={(e) => onChange("partner_name", e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Age</Label>
              <Input
                className="h-8 text-xs"
                type="number"
                placeholder="Age"
                value={data.partner_age || ""}
                onChange={(e) => onChange("partner_age", e.target.value)}
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label className="text-[11px]">Partner Phone (optional)</Label>
              <Input
                className="h-8 text-xs"
                type="tel"
                placeholder="10 digits"
                value={data.partner_phone || ""}
                onChange={(e) => onChange("partner_phone", e.target.value.replace(/\D/g, "").slice(0, 10))}
              />
            </div>
            <div className="flex items-end justify-between gap-2 rounded-md border bg-muted/30 px-2 py-1.5 sm:col-span-1">
              <Label className="text-[11px]">Both Live-in</Label>
              <Switch
                checked={!!data.both_live_in}
                onCheckedChange={(v) => onChange("both_live_in", v)}
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-[11px]">Partner Skills</Label>
            <div className="flex flex-wrap gap-1">
              {PARTNER_SKILLS.map((s) => {
                const active = partnerSkills.includes(s);
                return (
                  <Badge
                    key={s}
                    variant={active ? "default" : "outline"}
                    className="cursor-pointer text-[10px]"
                    onClick={() => togglePartnerSkill(s)}
                  >
                    {s}
                  </Badge>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
