import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MUMBAI_AREAS } from "@/data/serviceSkills";
import ComboboxInput from "@/components/ui/combobox-input";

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
        <Label>Where she wants to work * (select or type to add)</Label>
        <ComboboxInput
          options={MUMBAI_AREAS}
          selected={selectedAreas}
          onToggle={toggleArea}
          placeholder="Search area or type new..."
          allowCustom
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
        <ComboboxInput
          options={["Mumbai", "Delhi", "Bihar", "UP", "Rajasthan", "West Bengal", "Jharkhand", "Odisha", "Maharashtra", "Gujarat", "Tamil Nadu", "Kerala", "Karnataka"]}
          selected={data.native_place ? [data.native_place] : []}
          onToggle={(place) => onChange("native_place", data.native_place === place ? "" : place)}
          placeholder="Type or select native place..."
          allowCustom
        />
      </div>
    </div>
  );
}
