import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LANGUAGES } from "@/data/serviceSkills";
import { Upload } from "lucide-react";
import { useRef } from "react";

interface DocumentsStepProps {
  data: Record<string, any>;
  onChange: (key: string, value: any) => void;
}

const DOC_TYPES = [
  { key: "aadhaar_front", label: "Aadhaar Front" },
  { key: "aadhaar_back", label: "Aadhaar Back" },
  { key: "other_doc", label: "Other Document" },
];

export default function DocumentsStep({ data, onChange }: DocumentsStepProps) {
  const selectedLangs: string[] = data.languages || [];

  const toggleLang = (lang: string) => {
    const updated = selectedLangs.includes(lang)
      ? selectedLangs.filter((l) => l !== lang)
      : [...selectedLangs, lang];
    onChange("languages", updated);
  };

  return (
    <div className="space-y-5">
      {/* Document uploads */}
      <div className="space-y-3">
        <Label>Upload Documents</Label>
        <div className="grid gap-3 sm:grid-cols-3">
          {DOC_TYPES.map((doc) => (
            <DocUpload key={doc.key} docKey={doc.key} label={doc.label} data={data} onChange={onChange} />
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="salary">Salary Expectation (₹)</Label>
          <Input id="salary" type="number" placeholder="e.g. 15000" value={data.salary_expectation || ""} onChange={(e) => onChange("salary_expectation", e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="experience">Experience (years)</Label>
          <Input id="experience" type="number" placeholder="e.g. 5" value={data.experience_years || ""} onChange={(e) => onChange("experience_years", e.target.value)} />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>Languages Spoken</Label>
        <div className="flex flex-wrap gap-2">
          {LANGUAGES.map((lang) => (
            <Badge key={lang} variant={selectedLangs.includes(lang) ? "default" : "outline"} className="cursor-pointer px-3 py-1.5 text-xs" onClick={() => toggleLang(lang)}>
              {lang}
            </Badge>
          ))}
        </div>
      </div>

      {/* Referral & Source */}
      <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-4">
        <Label className="text-sm font-semibold">Referral & Source</Label>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Lead Source</Label>
            <Select value={data.lead_source || ""} onValueChange={(v) => onChange("lead_source", v)}>
              <SelectTrigger><SelectValue placeholder="How did she find us?" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="whatsapp_ad">WhatsApp Ad</SelectItem>
                <SelectItem value="facebook_ad">Facebook Ad</SelectItem>
                <SelectItem value="referral">Referral</SelectItem>
                <SelectItem value="walk_in">Walk-in</SelectItem>
                <SelectItem value="phone_call">Phone Call</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="acq_cost">Acquisition Cost (₹)</Label>
            <Input id="acq_cost" type="number" placeholder="Cost to acquire" value={data.acquisition_cost || ""} onChange={(e) => onChange("acquisition_cost", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ref_name">Referred By (Name)</Label>
            <Input id="ref_name" placeholder="Referrer name" value={data.referred_by_name || ""} onChange={(e) => onChange("referred_by_name", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ref_phone">Referred By (Phone)</Label>
            <Input id="ref_phone" type="tel" placeholder="Referrer phone" value={data.referred_by_phone || ""} onChange={(e) => onChange("referred_by_phone", e.target.value)} />
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="notes">Caller Notes</Label>
        <Textarea id="notes" placeholder="Any additional notes about this maid..." value={data.caller_notes || ""} onChange={(e) => onChange("caller_notes", e.target.value)} rows={3} />
      </div>
    </div>
  );
}

function DocUpload({ docKey, label, data, onChange }: { docKey: string; label: string; data: Record<string, any>; onChange: (k: string, v: any) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const preview = data[`${docKey}_preview`];

  return (
    <div>
      <button
        type="button"
        onClick={() => ref.current?.click()}
        className="flex h-28 w-full flex-col items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted/50 transition-colors hover:border-primary"
      >
        {preview ? (
          <img src={preview} alt={label} className="h-full w-full rounded-lg object-cover" />
        ) : (
          <>
            <Upload className="h-5 w-5 text-muted-foreground" />
            <span className="mt-1 text-xs text-muted-foreground">{label}</span>
          </>
        )}
      </button>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            onChange(`${docKey}_file`, file);
            onChange(`${docKey}_preview`, URL.createObjectURL(file));
          }
        }}
      />
    </div>
  );
}
