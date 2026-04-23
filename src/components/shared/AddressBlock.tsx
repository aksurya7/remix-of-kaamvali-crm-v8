import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface AddressFields {
  address_flat?: string | null;
  address_building?: string | null;
  address_landmark?: string | null;
  address_area?: string | null;
  address_city?: string | null;
  address_state?: string | null;
  address_pincode?: string | null;
}

interface Props {
  data: Record<string, any>;
  onChange: (key: string, value: any) => void;
  required?: boolean;
  /** When true, also writes a concatenated string into legacy field (e.g. current_address or location) */
  legacyField?: string;
}

/**
 * Concatenate structured address into a single readable string for legacy fields.
 */
export function composeAddress(d: Record<string, any>): string {
  const parts = [
    d.address_flat,
    d.address_building,
    d.address_landmark ? `Near ${d.address_landmark}` : null,
    d.address_area,
    d.address_city,
    d.address_state,
    d.address_pincode,
  ].filter((p) => p && String(p).trim());
  return parts.join(", ");
}

export default function AddressBlock({ data, onChange, required, legacyField }: Props) {
  const handle = (k: string, v: string) => {
    onChange(k, v);
    if (legacyField) {
      // Compose with the new value applied
      const merged = { ...data, [k]: v };
      onChange(legacyField, composeAddress(merged));
    }
  };

  return (
    <div className="space-y-3 rounded-lg border border-border bg-muted/20 p-3">
      <Label className="text-sm font-semibold">📍 Address {required && "*"}</Label>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="addr_flat" className="text-xs">Flat / Room No.</Label>
          <Input
            id="addr_flat"
            placeholder="e.g. A-204"
            value={data.address_flat || ""}
            onChange={(e) => handle("address_flat", e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="addr_building" className="text-xs">Building / Street</Label>
          <Input
            id="addr_building"
            placeholder="e.g. Sunrise Apartments"
            value={data.address_building || ""}
            onChange={(e) => handle("address_building", e.target.value)}
          />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="addr_landmark" className="text-xs">Landmark</Label>
          <Input
            id="addr_landmark"
            placeholder="Near hospital, school, mall…"
            value={data.address_landmark || ""}
            onChange={(e) => handle("address_landmark", e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="addr_area" className="text-xs">Area / Locality {required && "*"}</Label>
          <Input
            id="addr_area"
            placeholder="e.g. Andheri West"
            value={data.address_area || ""}
            onChange={(e) => handle("address_area", e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="addr_city" className="text-xs">City {required && "*"}</Label>
          <Input
            id="addr_city"
            placeholder="e.g. Mumbai"
            value={data.address_city || ""}
            onChange={(e) => handle("address_city", e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="addr_state" className="text-xs">State</Label>
          <Input
            id="addr_state"
            placeholder="e.g. Maharashtra"
            value={data.address_state || ""}
            onChange={(e) => handle("address_state", e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="addr_pincode" className="text-xs">Pincode</Label>
          <Input
            id="addr_pincode"
            inputMode="numeric"
            maxLength={6}
            placeholder="6-digit"
            value={data.address_pincode || ""}
            onChange={(e) => handle("address_pincode", e.target.value.replace(/\D/g, "").slice(0, 6))}
          />
        </div>
      </div>
    </div>
  );
}
