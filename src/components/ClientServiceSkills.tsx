import { useState, useEffect, useCallback } from "react";
import { ServiceType, SERVICE_LABELS, SERVICE_ICONS } from "@/types/maid";
import { SERVICE_SKILLS } from "@/data/serviceSkills";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";

interface ClientServiceSkillsProps {
  selectedServices: ServiceType[];
  skills: Record<string, string[]>;
  onSkillsChange: (skills: Record<string, string[]>) => void;
  notes?: string;
  onNotesChange?: (notes: string) => void;
}

export default function ClientServiceSkills({
  selectedServices,
  skills,
  onSkillsChange,
  notes,
  onNotesChange,
}: ClientServiceSkillsProps) {
  const [dbSkills, setDbSkills] = useState<Record<string, string[]>>({});

  useEffect(() => {
    supabase
      .from("custom_skills")
      .select("name, service_type")
      .eq("is_active", true)
      .order("sort_order")
      .then(({ data }) => {
        if (!data) return;
        const grouped: Record<string, string[]> = {};
        (data as any[]).forEach((s) => {
          if (!grouped[s.service_type]) grouped[s.service_type] = [];
          grouped[s.service_type].push(s.name);
        });
        setDbSkills(grouped);
      });
  }, []);

  const getSkillsForService = useCallback(
    (svc: ServiceType): string[] => {
      const db = dbSkills[svc] || [];
      const staticS = SERVICE_SKILLS[svc] || [];
      const merged = [...db];
      staticS.forEach((s) => {
        if (!merged.some((m) => m.toLowerCase() === s.toLowerCase())) merged.push(s);
      });
      return merged;
    },
    [dbSkills]
  );

  const toggleSkill = (service: ServiceType, skill: string) => {
    const current = skills[service] || [];
    const updated = current.includes(skill)
      ? current.filter((s) => s !== skill)
      : [...current, skill];
    onSkillsChange({ ...skills, [service]: updated });
  };

  if (selectedServices.length === 0) return null;

  return (
    <div className="space-y-4">
      <Label className="text-sm font-semibold">What tasks should the maid do? (Select skills per service)</Label>
      {selectedServices.map((svc) => {
        const available = getSkillsForService(svc);
        const selected = skills[svc] || [];
        return (
          <div key={svc} className="space-y-2">
            <p className="text-xs font-medium text-foreground">
              {SERVICE_ICONS[svc]} {SERVICE_LABELS[svc]}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {available.map((skill) => (
                <Badge
                  key={skill}
                  variant={selected.includes(skill) ? "default" : "outline"}
                  className="cursor-pointer text-[10px]"
                  onClick={() => toggleSkill(svc, skill)}
                >
                  {skill}
                </Badge>
              ))}
            </div>
            {selected.length > 0 && (
              <p className="text-[10px] text-muted-foreground">
                {selected.length} selected
              </p>
            )}
          </div>
        );
      })}
      {onNotesChange && (
        <div className="space-y-1.5">
          <Label className="text-xs">Additional task details / notes</Label>
          <Textarea
            rows={2}
            placeholder="Any specific instructions..."
            value={notes || ""}
            onChange={(e) => onNotesChange(e.target.value)}
            className="text-xs"
          />
        </div>
      )}
    </div>
  );
}
