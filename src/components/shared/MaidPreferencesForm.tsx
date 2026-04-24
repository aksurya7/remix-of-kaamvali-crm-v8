import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import SmartSelect from "@/components/SmartSelect";
import CommunitySelect from "@/components/shared/CommunitySelect";

interface Props {
  form: Record<string, any>;
  onChange: (key: string, value: any) => void;
}

export default function MaidPreferencesForm({ form, onChange }: Props) {
  const ageMin = parseInt(form.pref_age_min) || 0;
  const ageMax = parseInt(form.pref_age_max) || 0;
  const ageInvalid = ageMin > 0 && ageMax > 0 && ageMin > ageMax;
  const ageOutOfRange = (v: number) => v > 0 && (v < 18 || v > 80);
  const minOOR = ageOutOfRange(ageMin);
  const maxOOR = ageOutOfRange(ageMax);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label className="text-xs">Age Min</Label>
            <Input
              type="number"
              min={18}
              max={80}
              value={form.pref_age_min || ""}
              onChange={(e) => onChange("pref_age_min", e.target.value)}
              placeholder="e.g. 25"
              className={ageInvalid || minOOR ? "border-destructive" : ""}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Age Max</Label>
            <Input
              type="number"
              min={18}
              max={80}
              value={form.pref_age_max || ""}
              onChange={(e) => onChange("pref_age_max", e.target.value)}
              placeholder="e.g. 45"
              className={ageInvalid || maxOOR ? "border-destructive" : ""}
            />
          </div>
          {(ageInvalid || minOOR || maxOOR) && (
            <p className="text-xs text-destructive sm:col-span-2 -mt-2">
              {ageInvalid
                ? "Min age cannot be greater than max age"
                : "Age must be between 18 and 80"}
            </p>
          )}
          <div className="space-y-1.5">
            <Label className="text-xs">Preferred Religion</Label>
            <SmartSelect fieldName="religion" value={form.pref_religion || ""} onChange={(v) => onChange("pref_religion", v)} placeholder="Any" />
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
            <SmartSelect fieldName="location" value="" onChange={(v) => {
              if (v && !(form.pref_locations || []).includes(v)) {
                onChange("pref_locations", [...(form.pref_locations || []), v]);
              }
            }} placeholder="Add location" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Experience Preference</Label>
            <Select value={form.pref_experience || "any"} onValueChange={(v) => onChange("pref_experience", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="any">Any</SelectItem>
                <SelectItem value="fresher">Fresher</SelectItem>
                <SelectItem value="experienced">Experienced</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {form.pref_experience === "experienced" && (
            <div className="space-y-1.5">
              <Label className="text-xs">Min Experience (Years)</Label>
              <Input type="number" min={0} max={50} value={form.pref_experience_years || ""} onChange={(e) => onChange("pref_experience_years", e.target.value)} placeholder="e.g. 2" />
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
