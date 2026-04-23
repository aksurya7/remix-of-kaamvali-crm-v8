import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

interface Props {
  status: string | null | undefined;
  anniversary?: string | null;
  divorceNotes?: string | null;
  onChange: (patch: { marital_status?: string; marriage_anniversary?: string | null; divorce_notes?: string | null }) => void;
  compact?: boolean;
}

export const MARITAL_OPTIONS = [
  { value: "single", label: "Single" },
  { value: "married", label: "Married" },
  { value: "divorced", label: "Divorced" },
  { value: "widow", label: "Widow / Widower" },
];

export default function MaritalStatusSelector({ status, anniversary, divorceNotes, onChange, compact }: Props) {
  return (
    <div className={compact ? "grid gap-2" : "grid gap-3 sm:grid-cols-2"}>
      <div className="space-y-1.5">
        <Label className="text-xs">Marital Status</Label>
        <Select value={status || ""} onValueChange={(v) => onChange({ marital_status: v })}>
          <SelectTrigger>
            <SelectValue placeholder="Select status" />
          </SelectTrigger>
          <SelectContent>
            {MARITAL_OPTIONS.map((m) => (
              <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {status === "married" && (
        <div className="space-y-1.5">
          <Label className="text-xs">Anniversary Date</Label>
          <Input
            type="date"
            value={anniversary || ""}
            onChange={(e) => onChange({ marriage_anniversary: e.target.value || null })}
          />
        </div>
      )}

      {status === "divorced" && (
        <div className="space-y-1.5 sm:col-span-2">
          <Label className="text-xs">Divorce Notes (Optional)</Label>
          <Textarea
            placeholder="Any relevant details (children, custody, etc.)"
            value={divorceNotes || ""}
            onChange={(e) => onChange({ divorce_notes: e.target.value || null })}
            rows={2}
          />
        </div>
      )}
    </div>
  );
}
