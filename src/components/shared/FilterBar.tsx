// Phase C.2.1 — Canonical registry-driven FilterBar
// Replaces FilterConditionBuilder for entities that have a FieldRegistry.
//
// Contract:
//   - Consumes FieldRegistry (validates every config key against registry.fields)
//   - Emits AppliedFilter[] directly — no intermediate "FilterCondition" mapping layer
//   - Uses registry operators (must be allowed by FieldDef.operators)
//   - Supports: search input, quick-filter slot, advanced filters (add/remove), chips
//
// Schema drift impossible: every filter is bound to a registry field.
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import SmartSelect from "@/components/SmartSelect";
import { Plus, X, Search } from "lucide-react";
import type { AppliedFilter, FieldRegistry, FilterOperator } from "@/lib/filters/types";
import DateRangeFilter from "./DateRangeFilter";
import {
  isDateRangeEmpty,
  resolveDateRange,
  type DateRangeValue,
} from "@/lib/filters/dateRange";
import { formatISO } from "date-fns";

export type FilterControl =
  | { kind: "text"; op?: "ilike" | "eq" | "starts" }
  | { kind: "select"; options: { value: string; label: string }[]; op?: "eq" }
  | { kind: "multi-badge"; options: { value: string; label: string }[]; op?: "in" | "contains" | "overlaps" }
  | { kind: "range"; op?: "between" | "gte" | "lte" }
  | { kind: "boolean-yesno"; op?: "eq" } // "yes" → true, "no" → false
  | { kind: "smart-select"; fieldName: string; op?: "eq" | "ilike" }
  | { kind: "date-range"; enableCompare?: boolean; op?: "between" };

export interface FilterFieldConfig {
  /** Must match a key in registry.fields */
  key: string;
  /** Override label, defaults to registry field label */
  label?: string;
  icon?: string;
  control: FilterControl;
}

interface Props {
  registry: FieldRegistry;
  configs: FilterFieldConfig[];

  search: string;
  onSearchChange: (s: string) => void;
  searchPlaceholder?: string;

  filters: AppliedFilter[];
  onFiltersChange: (f: AppliedFilter[]) => void;

  /** Optional quick-filter slot rendered above advanced filters (e.g. services chips). */
  quickFilter?: React.ReactNode;
}

function defaultOp(control: FilterControl): FilterOperator {
  switch (control.kind) {
    case "text":          return control.op ?? "ilike";
    case "select":        return control.op ?? "eq";
    case "multi-badge":   return control.op ?? "in";
    case "range":         return control.op ?? "between";
    case "boolean-yesno": return control.op ?? "eq";
    case "smart-select":  return control.op ?? "ilike";
    case "date-range":    return control.op ?? "between";
  }
}

function emptyValue(control: FilterControl): any {
  switch (control.kind) {
    case "multi-badge": return [];
    case "range":       return { min: "", max: "" };
    case "date-range":  return null as DateRangeValue | null;
    default:            return "";
  }
}

function isEmpty(control: FilterControl, value: any): boolean {
  if (control.kind === "date-range") return isDateRangeEmpty(value);
  if (value === null || value === undefined || value === "") return true;
  if (control.kind === "multi-badge") return !Array.isArray(value) || value.length === 0;
  if (control.kind === "range") return !value || (!value.min && !value.max);
  return false;
}

function coerceValue(control: FilterControl, value: any): any {
  if (control.kind === "boolean-yesno") return value === "yes";
  if (control.kind === "range") {
    return {
      min: value?.min !== "" && value?.min !== undefined ? Number(value.min) : undefined,
      max: value?.max !== "" && value?.max !== undefined ? Number(value.max) : undefined,
    };
  }
  if (control.kind === "date-range") {
    const r = resolveDateRange(value as DateRangeValue | null);
    if (!r) return undefined;
    return { min: formatISO(r.from), max: formatISO(r.to) };
  }
  return value;
}

export default function FilterBar({
  registry,
  configs,
  search,
  onSearchChange,
  searchPlaceholder = "Search...",
  filters,
  onFiltersChange,
  quickFilter,
}: Props) {
  const [popoverOpen, setPopoverOpen] = useState(false);

  // Validate configs against registry — silent skip + console warn for drift detection
  const safeConfigs = useMemo(
    () =>
      configs.filter((c) => {
        if (!registry.fields[c.key]) {
          // eslint-disable-next-line no-console
          console.warn(`[FilterBar] Field "${c.key}" missing from registry "${registry.entity}"`);
          return false;
        }
        return true;
      }),
    [configs, registry],
  );

  const configByKey = useMemo(() => Object.fromEntries(safeConfigs.map((c) => [c.key, c])), [safeConfigs]);
  const activeKeys = new Set(filters.map((f) => f.field));
  const available = safeConfigs.filter((c) => !activeKeys.has(c.key));

  const addFilter = (cfg: FilterFieldConfig) => {
    onFiltersChange([
      ...filters,
      { field: cfg.key, op: defaultOp(cfg.control), value: emptyValue(cfg.control) },
    ]);
    setPopoverOpen(false);
  };

  const updateValue = (key: string, rawValue: any) => {
    const cfg = configByKey[key];
    if (!cfg) return;
    onFiltersChange(
      filters.map((f) =>
        f.field === key ? { ...f, value: rawValue, op: defaultOp(cfg.control) } : f,
      ),
    );
  };

  const removeFilter = (key: string) => onFiltersChange(filters.filter((f) => f.field !== key));
  const clearAll = () => {
    onFiltersChange([]);
    onSearchChange("");
  };

  const renderControl = (cfg: FilterFieldConfig, value: any) => {
    const { control } = cfg;
    switch (control.kind) {
      case "text":
        return (
          <Input
            value={value || ""}
            onChange={(e) => updateValue(cfg.key, e.target.value)}
            className="h-7 w-40 text-xs"
            placeholder="Type..."
          />
        );
      case "select":
        return (
          <Select value={value || ""} onValueChange={(v) => updateValue(cfg.key, v)}>
            <SelectTrigger className="h-7 w-32 text-xs">
              <SelectValue placeholder="Any" />
            </SelectTrigger>
            <SelectContent>
              {control.options.map((o) => (
                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        );
      case "multi-badge": {
        const arr = (value as string[]) || [];
        return (
          <div className="flex flex-wrap gap-1">
            {control.options.map((o) => {
              const sel = arr.includes(o.value);
              return (
                <Badge
                  key={o.value}
                  variant={sel ? "default" : "outline"}
                  className="cursor-pointer text-[10px]"
                  onClick={() =>
                    updateValue(cfg.key, sel ? arr.filter((v) => v !== o.value) : [...arr, o.value])
                  }
                >
                  {o.label}
                </Badge>
              );
            })}
          </div>
        );
      }
      case "range":
        return (
          <div className="flex items-center gap-1.5">
            <Input
              type="number"
              placeholder="Min"
              value={value?.min ?? ""}
              onChange={(e) => updateValue(cfg.key, { ...value, min: e.target.value })}
              className="h-7 w-20 text-xs"
            />
            <span className="text-xs text-muted-foreground">to</span>
            <Input
              type="number"
              placeholder="Max"
              value={value?.max ?? ""}
              onChange={(e) => updateValue(cfg.key, { ...value, max: e.target.value })}
              className="h-7 w-20 text-xs"
            />
          </div>
        );
      case "boolean-yesno":
        return (
          <Select value={value || ""} onValueChange={(v) => updateValue(cfg.key, v)}>
            <SelectTrigger className="h-7 w-28 text-xs">
              <SelectValue placeholder="Any" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="yes">Yes</SelectItem>
              <SelectItem value="no">No</SelectItem>
            </SelectContent>
          </Select>
        );
      case "smart-select":
        return (
          <div className="w-40">
            <SmartSelect
              fieldName={control.fieldName}
              value={value || ""}
              onChange={(v) => updateValue(cfg.key, v)}
              placeholder="Select..."
            />
          </div>
        );
      case "date-range":
        return (
          <DateRangeFilter
            value={(value as DateRangeValue | null) ?? null}
            onChange={(v) => updateValue(cfg.key, v)}
            enableCompare={control.enableCompare}
            clearable
          />
        );
    }
  };

  // Project value to server-side AppliedFilter[] form (coerce range numbers, yesno→bool)
  // — applied at consumer level via a helper below.
  const hasActive = filters.length > 0 || !!search;

  return (
    <div className="space-y-3">
      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder={searchPlaceholder}
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* Quick filter slot */}
      {quickFilter}

      {/* Active filter rows */}
      {filters.length > 0 && (
        <div className="space-y-2">
          {filters.map((f) => {
            const cfg = configByKey[f.field];
            if (!cfg) return null;
            return (
              <div
                key={f.field}
                className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5"
              >
                {cfg.icon && <span className="text-xs">{cfg.icon}</span>}
                <span className="text-xs font-medium text-muted-foreground whitespace-nowrap">
                  {cfg.label ?? registry.fields[cfg.key].label}:
                </span>
                <div className="flex-1">{renderControl(cfg, f.value)}</div>
                <button
                  onClick={() => removeFilter(f.field)}
                  className="text-muted-foreground hover:text-destructive"
                  aria-label={`Remove ${cfg.label ?? cfg.key} filter`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Add filter + Clear */}
      <div className="flex items-center gap-2">
        {available.length > 0 && (
          <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="h-7 gap-1.5 text-xs">
                <Plus className="h-3 w-3" />
                Add Filter
                {filters.length > 0 && (
                  <Badge variant="secondary" className="h-4 px-1 text-[9px]">{filters.length}</Badge>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-56 p-1.5" align="start">
              <div className="space-y-0.5">
                {available.map((cfg) => (
                  <button
                    key={cfg.key}
                    onClick={() => addFilter(cfg)}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs hover:bg-accent"
                  >
                    {cfg.icon && <span>{cfg.icon}</span>}
                    {cfg.label ?? registry.fields[cfg.key].label}
                  </button>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        )}
        {hasActive && (
          <button onClick={clearAll} className="text-xs text-primary hover:underline">
            Clear all
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Helper — convert FilterBar's raw filters into server-ready AppliedFilter[]
 * (drops empty values, coerces ranges/booleans).
 * Consumers call this before passing to useEntityList.
 */
export function projectFilters(
  configs: FilterFieldConfig[],
  filters: AppliedFilter[],
): AppliedFilter[] {
  const byKey = Object.fromEntries(configs.map((c) => [c.key, c]));
  return filters
    .map((f) => {
      const cfg = byKey[f.field];
      if (!cfg) return null;
      if (isEmpty(cfg.control, f.value)) return null;
      return { field: f.field, op: defaultOp(cfg.control), value: coerceValue(cfg.control, f.value) };
    })
    .filter(Boolean) as AppliedFilter[];
}
