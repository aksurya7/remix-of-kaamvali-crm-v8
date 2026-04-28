import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useEffect } from "react";

interface Props {
  dob: string | null | undefined;
  age: number | null | undefined;
  onChange: (patch: { date_of_birth?: string | null; age?: number | null }) => void;
}

function calcAge(dob: string): number | null {
  if (!dob) return null;
  const d = new Date(dob);
  if (isNaN(d.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - d.getFullYear();
  const m = today.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < d.getDate())) age--;
  return age >= 0 && age <= 120 ? age : null;
}

export default function DOBAgeInput({ dob, age, onChange }: Props) {
  // Auto-calc age when DOB changes (caller can override after)
  useEffect(() => {
    if (dob) {
      const calculated = calcAge(dob);
      if (calculated != null && calculated !== age) {
        onChange({ age: calculated });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dob]);

  const ageInvalid = age != null && (age < 18 || age > 80);
  const ageOptions = Array.from({ length: 63 }, (_, i) => 18 + i); // 18..80

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label className="text-xs">Date of Birth *</Label>
        <Input
          type="date"
          value={dob || ""}
          onChange={(e) => onChange({ date_of_birth: e.target.value || null })}
          max={new Date().toISOString().split("T")[0]}
        />
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs">Age {dob ? "(auto, editable)" : ""}</Label>
        <Select
          value={age != null ? String(age) : ""}
          onValueChange={(v) => onChange({ age: v ? parseInt(v, 10) : null })}
        >
          <SelectTrigger className={ageInvalid ? "border-destructive" : ""}>
            <SelectValue placeholder="Select age" />
          </SelectTrigger>
          <SelectContent className="max-h-64">
            {ageOptions.map((a) => (
              <SelectItem key={a} value={String(a)}>{a} years</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {ageInvalid && <p className="text-xs text-destructive">Age should be between 18 and 80</p>}
      </div>
    </div>
  );
}
