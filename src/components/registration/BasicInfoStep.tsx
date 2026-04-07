import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RELIGIONS } from "@/data/serviceSkills";
import { useState } from "react";

interface BasicInfoStepProps {
  data: Record<string, any>;
  onChange: (key: string, value: any) => void;
  phoneError?: string;
  showAadhaar?: boolean;
}

export default function BasicInfoStep({ data, onChange, phoneError, showAadhaar = true }: BasicInfoStepProps) {
  const [customReligion, setCustomReligion] = useState("");

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="name">Full Name *</Label>
          <Input id="name" placeholder="Enter full name" value={data.name || ""} onChange={(e) => onChange("name", e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="phone">Phone Number *</Label>
          <Input
            id="phone"
            type="tel"
            placeholder="10-digit number"
            value={data.phone || ""}
            onChange={(e) => onChange("phone", e.target.value)}
            className={phoneError ? "border-destructive" : ""}
          />
          {phoneError && <p className="text-xs text-destructive">{phoneError}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="alt_phone">Alt Phone</Label>
          <Input id="alt_phone" type="tel" placeholder="Alternative number" value={data.alt_phone || ""} onChange={(e) => onChange("alt_phone", e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email">Email (Optional)</Label>
          <Input id="email" type="email" placeholder="email@example.com" value={data.email || ""} onChange={(e) => onChange("email", e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="age">Age</Label>
          <Input id="age" type="number" placeholder="Age" value={data.age || ""} onChange={(e) => onChange("age", e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>Gender</Label>
          <Select value={data.gender || ""} onValueChange={(v) => onChange("gender", v)}>
            <SelectTrigger><SelectValue placeholder="Select gender" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="female">Female</SelectItem>
              <SelectItem value="male">Male</SelectItem>
              <SelectItem value="other">Other</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Religion</Label>
          <Select value={data.religion || ""} onValueChange={(v) => {
            onChange("religion", v);
            if (v !== "Other") setCustomReligion("");
          }}>
            <SelectTrigger><SelectValue placeholder="Select religion" /></SelectTrigger>
            <SelectContent>
              {RELIGIONS.map((r) => (
                <SelectItem key={r} value={r}>{r}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {data.religion === "Other" && (
            <div className="flex gap-2 mt-1">
              <Input placeholder="Type religion..." value={customReligion} onChange={(e) => setCustomReligion(e.target.value)} className="text-xs h-8" />
              {customReligion.trim() && (
                <button
                  type="button"
                  className="text-xs text-primary font-medium whitespace-nowrap"
                  onClick={() => { onChange("religion", customReligion.trim()); setCustomReligion(""); }}
                >
                  + Add
                </button>
              )}
            </div>
          )}
        </div>
        {showAadhaar && (
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="aadhaar">Aadhaar Number (Optional)</Label>
            <Input id="aadhaar" placeholder="12-digit Aadhaar number" value={data.aadhaar_number || ""} onChange={(e) => onChange("aadhaar_number", e.target.value.replace(/\D/g, "").slice(0, 12))} />
          </div>
        )}
      </div>
    </div>
  );
}
