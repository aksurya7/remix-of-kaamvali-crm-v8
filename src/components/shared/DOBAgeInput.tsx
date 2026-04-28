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
  // Auto-calc age whenever DOB changes; clear age when DOB cleared
  useEffect(() => {
    if (dob) {
      const calculated = calcAge(dob);
      if (calculated !== age) {
        onChange({ age: calculated });
      }
    } else if (age != null) {
      onChange({ age: null });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dob]);

  const ageInvalid = age != null && (age < 18 || age > 80);
  const displayAge = dob ? calcAge(dob) : age;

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
        <Label className="text-xs">Age (auto-calculated)</Label>
        <Input
          type="text"
          value={displayAge != null ? `${displayAge} years` : ""}
          readOnly
          disabled
          placeholder="Set DOB to calculate"
          className={ageInvalid ? "border-destructive bg-muted" : "bg-muted"}
        />
        {ageInvalid && <p className="text-xs text-destructive">Age should be between 18 and 80</p>}
      </div>
    </div>
  );
}
