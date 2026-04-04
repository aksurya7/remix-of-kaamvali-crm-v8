import { ServiceType, SERVICE_LABELS } from "@/types/maid";
import { SERVICE_SKILLS, CUISINES } from "@/data/serviceSkills";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface SkillsStepProps {
  services: ServiceType[];
  data: Record<string, any>;
  onChange: (key: string, value: any) => void;
}

export default function SkillsStep({ services, data, onChange }: SkillsStepProps) {
  const getSkills = (service: ServiceType): string[] => data[`skills_${service}`] || [];

  const toggleSkill = (service: ServiceType, skill: string) => {
    const key = `skills_${service}`;
    const current: string[] = data[key] || [];
    const updated = current.includes(skill) ? current.filter((s) => s !== skill) : [...current, skill];
    onChange(key, updated);
  };

  const selectedCuisines: string[] = data.cuisines || [];
  const toggleCuisine = (c: string) => {
    const updated = selectedCuisines.includes(c) ? selectedCuisines.filter((x) => x !== c) : [...selectedCuisines, c];
    onChange("cuisines", updated);
  };

  return (
    <div className="space-y-5">
      {/* Work Type & Hours */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Work Type *</Label>
          <Select value={data.work_type || ""} onValueChange={(v) => onChange("work_type", v)}>
            <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="full_time">Full Time</SelectItem>
              <SelectItem value="part_time">Part Time</SelectItem>
              <SelectItem value="live_in">Live In</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Working Hours *</Label>
          <Select value={data.work_hours || ""} onValueChange={(v) => onChange("work_hours", v)}>
            <SelectTrigger><SelectValue placeholder="Select hours" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="8">8 Hours</SelectItem>
              <SelectItem value="10">10 Hours</SelectItem>
              <SelectItem value="12">12 Hours</SelectItem>
              <SelectItem value="24">24 Hours (Live-in)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Per-service skills */}
      {services.length > 1 ? (
        <Tabs defaultValue={services[0]} className="w-full">
          <TabsList className="w-full">
            {services.map((s) => (
              <TabsTrigger key={s} value={s} className="flex-1 text-xs">{SERVICE_LABELS[s]}</TabsTrigger>
            ))}
          </TabsList>
          {services.map((service) => (
            <TabsContent key={service} value={service} className="mt-3">
              <SkillGrid
                service={service}
                skills={SERVICE_SKILLS[service]}
                selected={getSkills(service)}
                onToggle={(skill) => toggleSkill(service, skill)}
              />
              {service === "cook" && (
                <CookExtras data={data} onChange={onChange} selectedCuisines={selectedCuisines} toggleCuisine={toggleCuisine} />
              )}
            </TabsContent>
          ))}
        </Tabs>
      ) : services.length === 1 ? (
        <div className="space-y-3">
          <Label>{SERVICE_LABELS[services[0]]} — Skills</Label>
          <SkillGrid
            service={services[0]}
            skills={SERVICE_SKILLS[services[0]]}
            selected={getSkills(services[0])}
            onToggle={(skill) => toggleSkill(services[0], skill)}
          />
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
  return (
    <div className="flex flex-wrap gap-2">
      {skills.map((skill) => (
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
  return (
    <div className="mt-4 space-y-4 rounded-lg border border-border bg-muted/30 p-4">
      <div className="space-y-1.5">
        <Label>Diet Type</Label>
        <Select value={data.diet_type || ""} onValueChange={(v) => onChange("diet_type", v)}>
          <SelectTrigger><SelectValue placeholder="Select diet type" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="veg">Vegetarian</SelectItem>
            <SelectItem value="non_veg">Non-Vegetarian</SelectItem>
            <SelectItem value="both">Both (Veg & Non-Veg)</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label>Cuisines</Label>
        <div className="flex flex-wrap gap-2">
          {CUISINES.map((c) => (
            <Badge key={c} variant={selectedCuisines.includes(c) ? "default" : "outline"} className="cursor-pointer px-3 py-1.5 text-xs" onClick={() => toggleCuisine(c)}>
              {c}
            </Badge>
          ))}
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="best_dishes">Best Dishes</Label>
        <Input id="best_dishes" placeholder="e.g. Paneer Butter Masala, Biryani" value={data.best_dishes || ""} onChange={(e) => onChange("best_dishes", e.target.value)} />
      </div>
    </div>
  );
}
