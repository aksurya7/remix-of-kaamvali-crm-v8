import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { MUMBAI_AREAS } from "@/data/serviceSkills";
import { Textarea } from "@/components/ui/textarea";

interface LocationStepProps {
  data: Record<string, any>;
  onChange: (key: string, value: any) => void;
}

export default function LocationStep({ data, onChange }: LocationStepProps) {
  const selectedAreas: string[] = data.work_areas || [];

  const toggleArea = (area: string) => {
    const updated = selectedAreas.includes(area)
      ? selectedAreas.filter((a) => a !== area)
      : [...selectedAreas, area];
    onChange("work_areas", updated);
  };

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Label>Where she wants to work * (select areas)</Label>
        <div className="flex flex-wrap gap-2">
          {MUMBAI_AREAS.map((area) => (
            <Badge
              key={area}
              variant={selectedAreas.includes(area) ? "default" : "outline"}
              className="cursor-pointer px-3 py-1.5 text-xs transition-colors"
              onClick={() => toggleArea(area)}
            >
              {area}
            </Badge>
          ))}
        </div>
        <Input
          placeholder="Other area (type manually)"
          value={data.work_area_other || ""}
          onChange={(e) => onChange("work_area_other", e.target.value)}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="current_address">Current Address *</Label>
        <Textarea
          id="current_address"
          placeholder="Where she currently stays"
          value={data.current_address || ""}
          onChange={(e) => onChange("current_address", e.target.value)}
          rows={2}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="native_place">Native Place</Label>
        <Input
          id="native_place"
          placeholder="Her hometown / native place"
          value={data.native_place || ""}
          onChange={(e) => onChange("native_place", e.target.value)}
        />
      </div>
    </div>
  );
}
