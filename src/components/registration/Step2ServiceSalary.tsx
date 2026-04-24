import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import ServiceSelector from "@/components/shared/ServiceSelector";
import PrimaryServiceSelector from "@/components/shared/PrimaryServiceSelector";
import SalaryRangeSelector from "@/components/shared/SalaryRangeSelector";
import LeadSourceSelector from "@/components/shared/LeadSourceSelector";
import SmartCombobox from "@/components/SmartCombobox";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useSkills } from "@/hooks/useSkills";
import { useServiceCategories } from "@/hooks/useServiceCategories";
import { ServiceType } from "@/types/maid";
import { useState } from "react";

interface Props {
  data: Record<string, any>;
  onChange: (key: string, value: any) => void;
  selectedServices: ServiceType[];
  setSelectedServices: (s: ServiceType[]) => void;
  primaryService: string;
  setPrimaryService: (s: string) => void;
}

export default function Step2ServiceSalary({ data, onChange, selectedServices, setSelectedServices, primaryService, setPrimaryService }: Props) {
  const { getSkillsForService } = useSkills();
  const { labelMap } = useServiceCategories();
  const [customSkill, setCustomSkill] = useState<Record<string, string>>({});

  const workAreas: string[] = data.work_areas || [];
  const toggleArea = (a: string) => {
    const updated = workAreas.includes(a) ? workAreas.filter((x) => x !== a) : [...workAreas, a];
    onChange("work_areas", updated);
  };

  const toggleSkill = (svc: string, sk: string) => {
    const key = `skills_${svc}`;
    const cur: string[] = data[key] || [];
    onChange(key, cur.includes(sk) ? cur.filter((x) => x !== sk) : [...cur, sk]);
  };

  const addCustom = (svc: string) => {
    const v = customSkill[svc]?.trim();
    if (!v) return;
    const key = `skills_${svc}`;
    const cur: string[] = data[key] || [];
    if (!cur.includes(v)) onChange(key, [...cur, v]);
    setCustomSkill((p) => ({ ...p, [svc]: "" }));
  };

  return (
    <div className="space-y-4">
      {/* Services */}
      <div className="rounded-lg border border-border bg-card p-3">
        <ServiceSelector selected={selectedServices} onChange={setSelectedServices} variant="cards" label="Services Needed *" />
        {selectedServices.length > 1 && (
          <div className="mt-3">
            <PrimaryServiceSelector services={selectedServices} primaryService={primaryService} onPrimaryChange={setPrimaryService} />
          </div>
        )}
      </div>

      {/* Skills (compact, per service) */}
      {selectedServices.length > 0 && (
        <div className="rounded-lg border border-border bg-card p-3 space-y-3">
          <Label className="text-xs font-semibold">Skills *</Label>
          {selectedServices.map((svc) => {
            const dbSkills = getSkillsForService(svc as any);
            const selected: string[] = data[`skills_${svc}`] || [];
            const customs = selected.filter((s) => !dbSkills.includes(s));
            const all = [...dbSkills, ...customs];
            return (
              <div key={svc} className="space-y-1.5">
                <p className="text-[11px] font-medium text-muted-foreground">{labelMap[svc] || svc}</p>
                <div className="flex flex-wrap gap-1.5">
                  {all.length === 0 && <span className="text-[10px] italic text-muted-foreground">No skills configured. Add custom →</span>}
                  {all.map((sk) => (
                    <Badge key={sk} variant={selected.includes(sk) ? "default" : "outline"} className="cursor-pointer text-[11px]" onClick={() => toggleSkill(svc, sk)}>{sk}</Badge>
                  ))}
                </div>
                <div className="flex gap-1">
                  <Input className="h-7 text-xs" placeholder="+ custom skill" value={customSkill[svc] || ""} onChange={(e) => setCustomSkill((p) => ({ ...p, [svc]: e.target.value }))} />
                  {customSkill[svc]?.trim() && <button type="button" className="text-[11px] font-medium text-primary" onClick={() => addCustom(svc)}>Add</button>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Work type + hours */}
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

      {/* Salary range — expectation min/max */}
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

      {/* Current Location — abhi kaha pe ho? */}
      <div className="space-y-1.5">
        <Label className="text-xs">Current Location <span className="text-muted-foreground font-normal">(abhi kaha pe ho?)</span></Label>
        <SmartCombobox
          fieldName="location"
          selected={data.address_area ? [data.address_area] : []}
          onToggle={(p) => onChange("address_area", data.address_area === p ? "" : p)}
          placeholder="Where are you right now…"
          allowCustom
        />
      </div>

      {/* Work area */}
      <div className="space-y-1.5">
        <Label className="text-xs">Main Work Area *</Label>
        <SmartCombobox fieldName="location" selected={workAreas} onToggle={toggleArea} placeholder="Search or type area…" allowCustom />
      </div>

      {/* Lead Source */}
      <LeadSourceSelector
        category="maid"
        value={data.lead_source}
        detail={data.lead_source_detail}
        onChange={(patch) => Object.entries(patch).forEach(([k, v]) => onChange(k, v))}
      />
    </div>
  );
}
