import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Camera } from "lucide-react";
import { useRef } from "react";

interface BasicInfoStepProps {
  data: Record<string, any>;
  onChange: (key: string, value: any) => void;
}

export default function BasicInfoStep({ data, onChange }: BasicInfoStepProps) {
  const fileRef = useRef<HTMLInputElement>(null);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onChange("photo_file", file);
      onChange("photo_preview", URL.createObjectURL(file));
    }
  };

  return (
    <div className="space-y-4">
      {/* Photo Upload */}
      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex h-24 w-24 flex-col items-center justify-center rounded-full border-2 border-dashed border-primary/40 bg-muted transition-colors hover:border-primary"
        >
          {data.photo_preview ? (
            <img src={data.photo_preview} alt="Photo" className="h-full w-full rounded-full object-cover" />
          ) : (
            <>
              <Camera className="h-6 w-6 text-primary" />
              <span className="mt-1 text-[10px] text-muted-foreground">Add Photo</span>
            </>
          )}
        </button>
        <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handlePhotoChange} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="name">Full Name *</Label>
          <Input id="name" placeholder="Enter full name" value={data.name || ""} onChange={(e) => onChange("name", e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="phone">Phone Number *</Label>
          <Input id="phone" type="tel" placeholder="10-digit number" value={data.phone || ""} onChange={(e) => onChange("phone", e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="alt_phone">Alt Phone</Label>
          <Input id="alt_phone" type="tel" placeholder="Alternative number" value={data.alt_phone || ""} onChange={(e) => onChange("alt_phone", e.target.value)} />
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
          <Label htmlFor="religion">Religion</Label>
          <Input id="religion" placeholder="Religion" value={data.religion || ""} onChange={(e) => onChange("religion", e.target.value)} />
        </div>
      </div>
    </div>
  );
}
