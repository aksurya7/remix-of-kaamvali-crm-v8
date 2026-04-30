import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { useState } from "react";
import { AlertCircle } from "lucide-react";
import WorkTypeHoursSelector from "@/components/shared/WorkTypeHoursSelector";
import SearchableSelectWithAdd from "@/components/shared/SearchableSelectWithAdd";
import ChipInput from "@/components/shared/ChipInput";
import CuisinePicker from "@/components/shared/CuisinePicker";
import { Sparkles } from "lucide-react";
import { isTopWorkService, applyTopWorkToggle, topWorkState, intersectTopWork } from "@/data/topWork";
import { useSkills } from "@/hooks/useSkills";
import { useServiceCategories } from "@/hooks/useServiceCategories";
import { useCuisines, useDishes } from "@/hooks/useGlobalData";

interface SkillsStepProps {
  services: string[];
  data: Record<string, any>;
  onChange: (key: string, value: any) => void;
  showValidation?: boolean;
}

const DIET_OPTIONS = [
  { value: "veg", label: "Vegetarian" },
  { value: "non_veg", label: "Non-Vegetarian" },
  { value: "vegan", label: "Vegan" },
  { value: "jain", label: "Jain" },
  { value: "eggetarian", label: "Eggetarian" },
];

export default function SkillsStep({ services, data, onChange, showValidation }: SkillsStepProps) {
  const { getSkillsForService } = useSkills();
  const { labelMap } = useServiceCategories();
  const getSkills = (service: string): string[] => data[`skills_${service}`] || [];
  const [customSkillInputs, setCustomSkillInputs] = useState<Record<string, string>>({});

  const toggleSkill = (service: string, skill: string) => {
    const key = `skills_${service}`;
    const current: string[] = data[key] || [];
    const updated = current.includes(skill) ? current.filter((s) => s !== skill) : [...current, skill];
    onChange(key, updated);
  };

  const addCustomSkill = (service: string) => {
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

  const getLabel = (s: string) => labelMap[s] || s;

  const applyTopWork = (service: string) => {
    const available = getSkillsForService(service as any);
    const current: string[] = data[`skills_${service}`] || [];
    onChange(`skills_${service}`, applyTopWorkToggle(available, current, service));
  };

  return (
    <div className="space-y-5">
      <WorkTypeHoursSelector
        workType={data.work_type || ""}
        workHours={data.work_hours || ""}
        startTime={data.start_time || ""}
        endTime={data.end_time || ""}
        onWorkTypeChange={(v) => onChange("work_type", v)}
        onWorkHoursChange={(v) => onChange("work_hours", v)}
        onStartTimeChange={(v) => onChange("start_time", v)}
        onEndTimeChange={(v) => onChange("end_time", v)}
        showTimePicker={true}
      />

      {services.length > 1 ? (
        <Tabs defaultValue={services[0]} className="w-full">
          <TabsList className="w-full flex-wrap h-auto">
            {services.map((s) => (
              <TabsTrigger key={s} value={s} className="flex-1 text-xs relative">
                {getLabel(s)}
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
                  <AlertCircle className="h-3 w-3" /> Select at least 1 skill for {getLabel(service)}
                </p>
              )}
              <TopWorkChip
                service={service}
                available={getSkillsForService(service as any)}
                selected={getSkills(service)}
                onApply={() => applyTopWork(service)}
              />
              <SkillGrid
                service={service}
                skills={getSkillsForService(service as any)}
                selected={getSkills(service)}
                onToggle={(skill) => toggleSkill(service, skill)}
              />
              <div className="mt-2 flex gap-2">
                <Input
                  placeholder={`Add custom ${getLabel(service)} skill...`}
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
          <Label>{getLabel(services[0])} — Skills</Label>
          {showValidation && !(data[`skills_${services[0]}`]?.length > 0) && (
            <p className="text-xs text-destructive flex items-center gap-1">
              <AlertCircle className="h-3 w-3" /> Select at least 1 skill
            </p>
          )}
          <TopWorkChip
            service={services[0]}
            available={getSkillsForService(services[0] as any)}
            selected={getSkills(services[0])}
            onApply={() => applyTopWork(services[0])}
          />
          <SkillGrid
            service={services[0]}
            skills={getSkillsForService(services[0] as any)}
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

function TopWorkChip({ service, available, selected, onApply }: { service: string; available: string[]; selected: string[]; onApply: () => void }) {
  if (!isTopWorkService(service, "maid")) return null;
  if (intersectTopWork(available, service).length === 0) return null;
  const state = topWorkState(available, selected, service);
  const variant = state === "all" ? "default" : "outline";
  const label = state === "all" ? "✓ Top Work" : state === "partial" ? "Top Work (partial)" : "Top Work";
  return (
    <div className="mb-2">
      <Badge
        variant={variant}
        className="cursor-pointer px-3 py-1.5 text-xs gap-1 inline-flex items-center"
        onClick={onApply}
        title="Quick-select common household tasks"
      >
        <Sparkles className="h-3 w-3" />
        {label}
      </Badge>
    </div>
  );
}

function SkillGrid({ skills, selected, onToggle }: { service: string; skills: string[]; selected: string[]; onToggle: (s: string) => void }) {
  const customSelected = selected.filter((s) => !skills.includes(s));
  const allSkills = [...skills, ...customSelected];

  if (allSkills.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-border bg-muted/30 p-3 text-center text-xs text-muted-foreground">
        No skills configured for this service yet. Use the input below to add one, or ask an admin to add skills in Admin → Global Modules.
      </div>
    );
  }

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
  const { cuisines, refetch: refetchCuisines } = useCuisines("cook");
  const { dishes: allDishes } = useDishes();
  
  // Get dishes for selected cuisines
  const cuisineNameToId = Object.fromEntries(cuisines.map(c => [c.name, c.id]));
  const selectedCuisineIds = selectedCuisines.map(name => cuisineNameToId[name]).filter(Boolean);
  const autoDishes = allDishes.filter(d => selectedCuisineIds.includes(d.cuisine_id)).map(d => d.name);
  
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
        <CuisinePicker
          value={selectedCuisines}
          onChange={(arr) => onChange("cuisines", arr)}
        />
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
        <Label htmlFor="best_dishes">Best / Signature Dishes</Label>
        <ChipInput
          value={Array.isArray(data.best_dishes) ? data.best_dishes : (data.best_dishes ? String(data.best_dishes).split(",").map((s) => s.trim()).filter(Boolean) : [])}
          onChange={(arr) => onChange("best_dishes", arr)}
          placeholder="Type a dish, press Enter…"
        />
      </div>
    </div>
  );
}
