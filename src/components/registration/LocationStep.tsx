import { Label } from "@/components/ui/label";
import SmartCombobox from "@/components/SmartCombobox";
import AddressBlock, { composeAddress } from "@/components/shared/AddressBlock";

interface LocationStepProps {
  data: Record<string, any>;
  onChange: (key: string, value: any) => void;
}

export default function LocationStep({ data, onChange }: LocationStepProps) {
  return (
    <div className="space-y-5">
      {/* Structured current address */}
      <div className="space-y-1">
        <Label className="text-sm font-semibold">Current Residence *</Label>
        <p className="text-xs text-muted-foreground">Where she currently lives</p>
      </div>
      <AddressBlock
        data={data}
        onChange={onChange}
        required
        legacyField="current_address"
      />

      {/* Native place (kept simple) */}
      <div className="space-y-1.5">
        <Label htmlFor="native_place" className="text-xs">Native Place</Label>
        <SmartCombobox
          fieldName="native_place"
          selected={data.native_place ? [data.native_place] : []}
          onToggle={(place) => onChange("native_place", data.native_place === place ? "" : place)}
          placeholder="Type or select native place..."
          allowCustom
        />
      </div>

      {/* Preview compact */}
      {composeAddress(data) && (
        <p className="text-[11px] text-muted-foreground italic">
          📌 {composeAddress(data)}
        </p>
      )}
    </div>
  );
}
