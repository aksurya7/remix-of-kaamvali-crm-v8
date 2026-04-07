import { ServiceType, SERVICE_LABELS } from "@/types/maid";
import { SERVICE_SKILLS, CUISINE_DISHES, TIME_SLOTS } from "@/data/serviceSkills";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { useState } from "react";
import { AlertCircle } from "lucide-react";

interface SkillsStepProps {
  services: ServiceType[];
  data: Record<string, any>;
  onChange: (key: string, value: any) => void;
  showValidation?: boolean;
}

const PART_TIME_HOURS = ["0.5", "1", "2", "3", "4", "5", "6"];
const FULL_TIME_HOURS = ["6", "7", "8", "9", "10", "11", "12", "13", "14", "15"];

const DIET_OPTIONS = [
  { value: "veg", label: "Vegetarian" },
  { value: "non_veg", label: "Non-Vegetarian" },
  { value: "vegan", label: "Vegan" },
  { value: "jain", label: "Jain" },
  { value: "eggetarian", label: "Eggetarian" },
];

function getHoursForType(workType: string): string[] {
  if (workType === "part_time") return PART_TIME_HOURS;
  if (workType === "full_time") return FULL_TIME_HOURS;
  return [];
}

export default function SkillsStep({ services, data, onChange, showValidation }: SkillsStepProps) {
  const getSkills = (service: ServiceType): string[] => data[`skills_${service}`] || [];
  const [customSkillInputs, setCustomSkillInputs] = useState<Record<string, string>>({});

  const toggleSkill = (service: ServiceType, skill: string) => {
    const key = `skills_${service}`;
    const current: string[] = data[key] || [];
    const updated = current.includes(skill) ? current.filter((s) => s !== skill) : [...current, skill];
    onChange(key, updated);
  };

  const addCustomSkill = (service: ServiceType) => {
    const val = customSkillInputs[service]?.trim();
    if (!val) return;
    const key = `skills_${service}`;
    const current: string[] = data[key] || [];
    if (!current.includes(val)) onChange(key, [...current, val]);
    setCustomSkillInputs((p) => ({ ...p, [service]: "" }));
  };

  const selectedCuisines: string[] = data.cuisines || [];
  const toggleCuisine = (c: string) => {
    const updated = selectedCuisines.includes(c) ? selectedCuisines.filter((x) => x !== c) : [...selectedCuisines, c];
    onChange("cuisines", updated);
  };

  const isLiveIn = data.work_type === "live_in";
  const workType = data.work_type || "";
  const hoursOptions = getHoursForType(workType);

  const missingSkillServices = showValidation
    ? services.filter((s) => !(data[`skills_${s}`]?.length > 0))
    : [];

  return (
    <div className="space-y-5">
      {/* Work Type & Hours */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Work Type *</Label>
          <Select value={workType} onValueChange={(v) => {
            onChange("work_type", v);
            if (v === "live_in") {
              onChange("work_hours", "24");
            } else {
              // Clear incompatible work_hours
              const newOptions = getHoursForType(v);
              if (!newOptions.includes(data.work_hours)) onChange("work_hours", "");
            }
          }}>
            <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="full_time">Full Time (6-15 hrs)</SelectItem>
              <SelectItem value="part_time">Part Time (30 min - 6 hrs)</SelectItem>
              <SelectItem value="live_in">Live In (24 hrs)</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Working Hours *</Label>
          {isLiveIn ? (
            <Input value="24 Hours (Live-in)" disabled className="bg-muted" />
          ) : (
            <Select value={data.work_hours || ""} onValueChange={(v) => onChange("work_hours", v)} disabled={!workType}>
              <SelectTrigger><SelectValue placeholder={workType ? "Select hours" : "Select work type first"} /></SelectTrigger>
              <SelectContent>
                {hoursOptions.map((h) => (
                  <SelectItem key={h} value={h}>
                    {h === "0.5" ? "30 Minutes" : `${h} Hour${parseFloat(h) > 1 ? "s" : ""}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      {/* Time selection - only if NOT live-in */}
      {!isLiveIn && workType && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Start Time</Label>
            <Select value={data.start_time || ""} onValueChange={(v) => onChange("start_time", v)}>
              <SelectTrigger><SelectValue placeholder="From" /></SelectTrigger>
              <SelectContent>
                {TIME_SLOTS.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>End Time</Label>
            <Select value={data.end_time || ""} onValueChange={(v) => onChange("end_time", v)}>
              <SelectTrigger><SelectValue placeholder="To" /></SelectTrigger>
              <SelectContent>
                {TIME_SLOTS.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}
      {isLiveIn && (
        <p className="text-xs text-muted-foreground rounded-md bg-muted p-2">24-hour live-in — no specific timing needed</p>
      )}

      {/* Per-service skills */}
      {services.length > 1 ? (
        <Tabs defaultValue={services[0]} className="w-full">
          <TabsList className="w-full flex-wrap h-auto">
            {services.map((s) => (
              <TabsTrigger key={s} value={s} className="flex-1 text-xs relative">
                {SERVICE_LABELS[s]}
                {showValidation && !(data[`skills_${s}`]?.length > 0) && (
                  <AlertCircle className="h-3 w-3 text-destructive ml-1" />
                )}
              </TabsTrigger>
            ))}
          </TabsList>
          {services.map((service) => (
            <TabsContent key={service} value={service} className="mt-3">
              {showValidation && !(data[`skills_${service}`]?.length > 0) && (
                <p className="text-xs text-destructive mb-2 flex items-center gap-1">
                  <AlertCircle className="h-3 w-3" /> Select at least 1 skill for {SERVICE_LABELS[service]}
                </p>
              )}
              <SkillGrid
                service={service}
                skills={SERVICE_SKILLS[service]}
                selected={getSkills(service)}
                onToggle={(skill) => toggleSkill(service, skill)}
              />
              <div className="mt-2 flex gap-2">
                <Input
                  placeholder={`Add custom ${SERVICE_LABELS[service]} skill...`}
                  value={customSkillInputs[service] || ""}
                  onChange={(e) => setCustomSkillInputs((p) => ({ ...p, [service]: e.target.value }))}
                  className="text-xs h-8"
                />
                <button type="button" className="text-xs text-primary font-medium whitespace-nowrap" onClick={() => addCustomSkill(service)}>+ Add</button>
              </div>
              {service === "cook" && (
                <CookExtras data={data} onChange={onChange} selectedCuisines={selectedCuisines} toggleCuisine={toggleCuisine} />
              )}
            </TabsContent>
          ))}
        </Tabs>
      ) : services.length === 1 ? (
        <div className="space-y-3">
          <Label>{SERVICE_LABELS[services[0]]} — Skills</Label>
          {showValidation && !(data[`skills_${services[0]}`]?.length > 0) && (
            <p className="text-xs text-destructive flex items-center gap-1">
              <AlertCircle className="h-3 w-3" /> Select at least 1 skill
            </p>
          )}
          <SkillGrid
            service={services[0]}
            skills={SERVICE_SKILLS[services[0]]}
            selected={getSkills(services[0])}
            onToggle={(skill) => toggleSkill(services[0], skill)}
          />
          <div className="flex gap-2">
            <Input
              placeholder={`Add custom skill...`}
              value={customSkillInputs[services[0]] || ""}
              onChange={(e) => setCustomSkillInputs((p) => ({ ...p, [services[0]]: e.target.value }))}
              className="text-xs h-8"
            />
            <button type="button" className="text-xs text-primary font-medium whitespace-nowrap" onClick={() => addCustomSkill(services[0])}>+ Add</button>
          </div>
          {services[0] === "cook" && (
            <CookExtras data={data} onChange={onChange} selectedCuisines={selectedCuisines} toggleCuisine={toggleCuisine} />
          )}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Go back and select at least one service.</p>
      )}
    </div>
  );
}

function SkillGrid({ skills, selected, onToggle }: { service: ServiceType; skills: string[]; selected: string[]; onToggle: (s: string) => void }) {
  const customSelected = selected.filter((s) => !skills.includes(s));
  const allSkills = [...skills, ...customSelected];

  return (
    <div className="flex flex-wrap gap-2">
      {allSkills.map((skill) => (
        <Badge
          key={skill}
          variant={selected.includes(skill) ? "default" : "outline"}
          className="cursor-pointer px-3 py-1.5 text-xs transition-colors"
          onClick={() => onToggle(skill)}
        >
          {skill}
        </Badge>
      ))}
    </div>
  );
}

function CookExtras({ data, onChange, selectedCuisines, toggleCuisine }: {
  data: Record<string, any>;
  onChange: (k: string, v: any) => void;
  selectedCuisines: string[];
  toggleCuisine: (c: string) => void;
}) {
  const allCuisineNames = Object.keys(CUISINE_DISHES);
  const autoDishes: string[] = selectedCuisines.flatMap((c) => CUISINE_DISHES[c] || []);
  const selectedDishes: string[] = data.selected_dishes || [];
  const dietTypes: string[] = data.diet_type_list || (data.diet_type ? [data.diet_type] : []);

  const toggleDiet = (val: string) => {
    const updated = dietTypes.includes(val) ? dietTypes.filter((d) => d !== val) : [...dietTypes, val];
    onChange("diet_type_list", updated);
    onChange("diet_type", updated.join(", "));
  };

  const toggleDish = (d: string) => {
    const updated = selectedDishes.includes(d) ? selectedDishes.filter((x) => x !== d) : [...selectedDishes, d];
    onChange("selected_dishes", updated);
  };

  return (
    <div className="mt-4 space-y-4 rounded-lg border border-border bg-muted/30 p-4">
      <div className="space-y-2">
        <Label>Diet Type</Label>
        <div className="flex flex-wrap gap-3">
          {DIET_OPTIONS.map((opt) => (
            <label key={opt.value} className="flex items-center gap-2 text-sm cursor-pointer">
              <Checkbox
                checked={dietTypes.includes(opt.value)}
                onCheckedChange={() => toggleDiet(opt.value)}
              />
              {opt.label}
            </label>
          ))}
        </div>
      </div>
      <div className="space-y-1.5">
        <Label>Cuisines</Label>
        <div className="flex flex-wrap gap-2">
          {allCuisineNames.map((c) => (
            <Badge key={c} variant={selectedCuisines.includes(c) ? "default" : "outline"} className="cursor-pointer px-3 py-1.5 text-xs" onClick={() => toggleCuisine(c)}>
              {c}
            </Badge>
          ))}
        </div>
      </div>

      {autoDishes.length > 0 && (
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Popular dishes from selected cuisines (tap to select):</Label>
          <div className="flex flex-wrap gap-1.5">
            {[...new Set(autoDishes)].map((dish) => (
              <Badge
                key={dish}
                variant={selectedDishes.includes(dish) ? "default" : "outline"}
                className="cursor-pointer px-2 py-1 text-[10px] transition-colors"
                onClick={() => toggleDish(dish)}
              >
                {dish}
              </Badge>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="best_dishes">Best Dishes (or type manually)</Label>
        <Input id="best_dishes" placeholder="e.g. Paneer Butter Masala, Biryani" value={data.best_dishes || ""} onChange={(e) => onChange("best_dishes", e.target.value)} />
      </div>
    </div>
  );
}
