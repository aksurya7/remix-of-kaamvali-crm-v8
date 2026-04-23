import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { useLeadSources } from "@/hooks/useLeadSources";

interface Props {
  category: "maid" | "client";
  value: string | null | undefined;
  detail?: string | null;
  onChange: (patch: { lead_source?: string; lead_source_detail?: string | null }) => void;
  required?: boolean;
}

export default function LeadSourceSelector({ category, value, detail, onChange, required }: Props) {
  const { sources, loading } = useLeadSources(category);

  const showDetail = ["Reference", "Existing Maid", "Other"].includes(value || "");

  return (
    <div className="space-y-2">
      <div className="space-y-1.5">
        <Label className="text-xs">Lead Source {required && "*"}</Label>
        <Select value={value || ""} onValueChange={(v) => onChange({ lead_source: v })}>
          <SelectTrigger>
            <SelectValue placeholder={loading ? "Loading..." : "Select lead source"} />
          </SelectTrigger>
          <SelectContent>
            {sources.map((s) => (
              <SelectItem key={s.id} value={s.name}>
                {s.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {showDetail && (
        <div className="space-y-1.5">
          <Label className="text-xs">
            {value === "Reference" || value === "Existing Maid" ? "Referrer Name / Phone" : "Specify"}
          </Label>
          <Input
            placeholder="Add details..."
            value={detail || ""}
            onChange={(e) => onChange({ lead_source_detail: e.target.value || null })}
          />
        </div>
      )}
    </div>
  );
}
