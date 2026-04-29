import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useLeadSources } from "@/hooks/useLeadSources";
import SearchableSelectWithAdd from "@/components/shared/SearchableSelectWithAdd";

interface Props {
  category: "maid" | "client";
  value: string | null | undefined;
  detail?: string | null;
  onChange: (patch: { lead_source?: string; lead_source_detail?: string | null }) => void;
  required?: boolean;
}

export default function LeadSourceSelector({ category, value, detail, onChange, required }: Props) {
  const { sources, loading, refetch } = useLeadSources(category);

  const showDetail = ["Reference", "Existing Maid", "Other"].includes(value || "");

  return (
    <div className="space-y-2">
      <div className="space-y-1.5">
        <Label className="text-xs">Lead Source {required && "*"}</Label>
        <SearchableSelectWithAdd
          value={value || ""}
          onChange={(v) => onChange({ lead_source: v })}
          options={sources.map((s) => s.name)}
          placeholder={loading ? "Loading..." : "Select lead source"}
          searchPlaceholder="Search or type new lead source..."
          loading={loading}
          addNew={{
            fieldName: "lead_source",
            table: "lead_sources",
            extraInsert: { category: category === "maid" ? "maid" : "client" },
            onAdded: async () => { await (refetch as any)?.(); },
            createdBy: "Caller",
          }}
        />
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
