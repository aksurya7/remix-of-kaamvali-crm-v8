import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import SearchableSelect from "@/components/shared/SearchableSelect";
import CommunitySelect from "@/components/shared/CommunitySelect";
import { useReligions } from "@/hooks/useGlobalData";
import { useFieldOptions } from "@/hooks/useFieldOptions";

interface Props {
  form: Record<string, any>;
  onChange: (key: string, value: any) => void;
}

const AGE_OPTIONS = Array.from({ length: 53 }, (_, i) => String(18 + i)); // 18..70

export default function MaidPreferencesForm({ form, onChange }: Props) {
  const ageMin = parseInt(form.pref_age_min) || 0;
  const ageMax = parseInt(form.pref_age_max) || 0;
  const ageInvalid = ageMin > 0 && ageMax > 0 && ageMin > ageMax;

  const { names: religionNames } = useReligions();
  const { getOptions } = useFieldOptions();
  const locationOptions = getOptions("location");

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label className="text-xs">Age Min</Label>
          <SearchableSelect
            value={form.pref_age_min || ""}
            onChange={(v) => onChange("pref_age_min", v)}
            options={AGE_OPTIONS}
            placeholder="Select"
            searchPlaceholder="Search age..."
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Age Max</Label>
          <SearchableSelect
            value={form.pref_age_max || ""}
            onChange={(v) => onChange("pref_age_max", v)}
            options={AGE_OPTIONS}
            placeholder="Select"
            searchPlaceholder="Search age..."
          />
        </div>
        {ageInvalid && (
          <p className="text-xs text-destructive sm:col-span-2 -mt-2">
            Min age cannot be greater than max age
          </p>
        )}
        <div className="space-y-1.5">
          <Label className="text-xs">Preferred Religion</Label>
          <SearchableSelect
            value={form.pref_religion || ""}
            onChange={(v) => onChange("pref_religion", v)}
            options={religionNames}
            placeholder="Any"
            searchPlaceholder="Search religion..."
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Preferred Community</Label>
          <CommunitySelect religion={form.pref_religion || ""} value={form.pref_caste || ""} onChange={(v) => onChange("pref_caste", v)} placeholder="Any" />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label className="text-xs">Preferred Locations (multi-select)</Label>
          <div className="flex flex-wrap gap-1.5 mb-1">
            {(form.pref_locations || []).map((loc: string) => (
              <Badge key={loc} variant="default" className="gap-1 text-[10px]">
                {loc}
                <span className="cursor-pointer" onClick={() => onChange("pref_locations", (form.pref_locations || []).filter((l: string) => l !== loc))}>×</span>
              </Badge>
            ))}
          </div>
          <SearchableSelect
            value=""
            onChange={(v) => {
              if (v && !(form.pref_locations || []).includes(v)) {
                onChange("pref_locations", [...(form.pref_locations || []), v]);
              }
            }}
            options={locationOptions}
            placeholder="Add location"
            searchPlaceholder="Search locations..."
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Experience Preference</Label>
          <SearchableSelect
            value={form.pref_experience || "any"}
            onChange={(v) => onChange("pref_experience", v || "any")}
            options={[
              { value: "any", label: "Any" },
              { value: "fresher", label: "Fresher" },
              { value: "experienced", label: "Experienced" },
            ]}
            placeholder="Any"
            clearable={false}
          />
        </div>
        {form.pref_experience === "experienced" && (
          <div className="space-y-1.5">
            <Label className="text-xs">Min Experience (Years)</Label>
            <SearchableSelect
              value={form.pref_experience_years || ""}
              onChange={(v) => onChange("pref_experience_years", v)}
              options={Array.from({ length: 31 }, (_, i) => String(i))}
              placeholder="Select"
              searchPlaceholder="Search years..."
            />
          </div>
        )}
        <div className="space-y-1.5 sm:col-span-2">
          <Label className="text-xs">Preference Notes</Label>
          <Textarea value={form.pref_notes || ""} onChange={(e) => onChange("pref_notes", e.target.value)} rows={2} placeholder="Any extra preferences or notes..." />
        </div>
      </div>
    </div>
  );
}
