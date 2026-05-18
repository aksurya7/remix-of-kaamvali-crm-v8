// Phase C.3.5 — Canonical type → control renderer.
// Single source of truth used by:
//   - RegistryFilterSection (chip popovers)
//   - FilterBar (inline filter rows)
//
// Driven by a normalized FieldType + optional options/fieldName. All other
// callers should be migrated here; do NOT add new type→control branches
// elsewhere.

import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import DateRangeFilter from "@/components/shared/DateRangeFilter";
import SmartSelect from "@/components/SmartSelect";
import type { FieldType } from "@/lib/filters/types";
import type { DateRangeValue } from "@/lib/filters/dateRange";

export type ValueEditorType = FieldType | "smart-select" | "date-range";

interface Props {
  type: ValueEditorType;
  value: any;
  onChange: (v: any) => void;
  options?: { value: string; label: string }[];
  /** smart-select only */
  fieldName?: string;
  /** enable compare for date-range */
  enableCompare?: boolean;
  autoFocus?: boolean;
  placeholder?: string;
  /** size affects input/select height + width hints */
  size?: "sm" | "md";
}

export default function ValueEditor({
  type,
  value,
  onChange,
  options,
  fieldName,
  enableCompare,
  autoFocus,
  placeholder,
  size = "md",
}: Props) {
  const h = size === "sm" ? "h-7" : "h-8";
  const txt = "text-xs";

  switch (type) {
    case "boolean":
      return (
        <Select
          value={value === true ? "yes" : value === false ? "no" : (value || "")}
          onValueChange={(v) => onChange(v === "yes")}
        >
          <SelectTrigger className={`${h} ${txt}`}><SelectValue placeholder="Any" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="yes">Yes</SelectItem>
            <SelectItem value="no">No</SelectItem>
          </SelectContent>
        </Select>
      );

    case "date":
    case "date-range":
      return (
        <DateRangeFilter
          value={(value as DateRangeValue | null) ?? null}
          onChange={onChange}
          enableCompare={enableCompare}
          clearable
        />
      );

    case "number":
									      return (
        <div className="flex items-center gap-1.5">
          <Input
            type="number"
            placeholder="Min"
            value={value?.min ?? ""}
            onChange={(e) => onChange({ ...value, min: e.target.value })}
            className={`${h} w-20 ${txt}`}
          />
          <span className={`${txt} text-muted-foreground`}>to</span>
          <Input
            type="number"
            placeholder="Max"
            value={value?.max ?? ""}
            onChange={(e) => onChange({ ...value, max: e.target.value })}
            className={`${h} w-20 ${txt}`}
          />
        </div>
      );

    case "select":
      if (options && options.length > 0) {
        return (
          <Select value={value || ""} onValueChange={onChange}>
            <SelectTrigger className={`${h} ${txt}`}>
              <SelectValue placeholder={placeholder ?? "Choose..."} />
            </SelectTrigger>
            <SelectContent>
              {options.map((o) => (
                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        );
      }
      return (
        <Input
          autoFocus={autoFocus}
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          className={`${h} ${txt}`}
          placeholder={placeholder ?? "Value..."}
        />
      );

    case "multi-select":
    case "array-contains": {
      const arr = (value as string[]) || [];
      if (options && options.length > 0) {
        return (
          <div className="flex flex-wrap gap-1">
            {options.map((o) => {
              const sel = arr.includes(o.value);
              return (
                <Badge
                  key={o.value}
                  variant={sel ? "default" : "outline"}
                  className="cursor-pointer text-[10px]"
                  onClick={() => onChange(sel ? arr.filter((v) => v !== o.value) : [...arr, o.value])}
                >
                  {o.label}
                </Badge>
              );
            })}
          </div>
        );
      }
      return (
        <Input
          autoFocus={autoFocus}
          value={arr.join(", ")}
          onChange={(e) => onChange(e.target.value.split(",").map((s) => s.trim()).filter(Boolean))}
          className={`${h} ${txt}`}
          placeholder="Comma-separated..."
        />
      );
    }

    case "smart-select":
      return (
        <div className="w-40">
          <SmartSelect
            fieldName={fieldName || ""}
            value={value || ""}
            onChange={onChange}
            placeholder={placeholder ?? "Select..."}
          />
        </div>
      );

    case "uuid":
    case "text":
    default:
      return (
        <Input
          autoFocus={autoFocus}
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          className={`${h} ${txt}`}
          placeholder={placeholder ?? "Type to filter..."}
        />
      );
  }
}
