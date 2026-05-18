// Phase C.3.2 — Registry-driven filter discovery
// Turns a FieldRegistry into:
//   - a discoverable, grouped, searchable filter catalogue
//   - FilterFieldConfig[] usable by FilterBar/OperationalToolbar
//   - a client-side filter evaluator (Explorer-style pages that filter in memory)
//
// This is the single source of truth used by the Filters page so new fields
// added to a registry automatically become available without UI changes.

import type {
  FieldDef,
  FieldRegistry,
  FilterOperator,
  AppliedFilter,
} from "./types";
import type { FilterControl, FilterFieldConfig } from "@/components/shared/FilterBar";
import { resolveDateRange, type DateRangeValue } from "./dateRange";

// ───────────────────────────────────────────────────────────────────────────
// Discovery
// ───────────────────────────────────────────────────────────────────────────

export const DEFAULT_CATEGORY = "General";

/** Canonical category ordering — unknown categories appended in insertion order. */
export const CATEGORY_ORDER = [
  "Identity",
  "Personal",
  "Work",
  "Skills",
  "Availability",
  "Financial",
  "Contract",
  "Operational",
  "Documents",
  "Status",
  DEFAULT_CATEGORY,
] as const;

export interface EnrichedFieldDef extends FieldDef {
  category: string;
}

interface DiscoverOpts {
  /** If true, drop fields with `hiddenFromExplorer: true`. */
  excludeHidden?: boolean;
}

export function getFilterableFields(
  registry: FieldRegistry,
  opts: DiscoverOpts = {},
): EnrichedFieldDef[] {
  const out: EnrichedFieldDef[] = [];
  for (const def of Object.values(registry.fields)) {
    if (def.filterable === false) continue;
    if (opts.excludeHidden && def.hiddenFromExplorer) continue;
    // Skip pure uuid joins unless they explicitly opt-in (no usable picker UI).
    if (def.type === "uuid" && !def.options && !def.filterable) continue;
    out.push({ ...def, category: def.category ?? DEFAULT_CATEGORY });
  }
  // Sort by displayPriority asc, then label.
  out.sort((a, b) => {
    const pa = a.displayPriority ?? 1000;
    const pb = b.displayPriority ?? 1000;
    if (pa !== pb) return pa - pb;
    return a.label.localeCompare(b.label);
  });
  return out;
}

export function groupByCategory(fields: EnrichedFieldDef[]): { category: string; fields: EnrichedFieldDef[] }[] {
  const map = new Map<string, EnrichedFieldDef[]>();
  for (const f of fields) {
    const arr = map.get(f.category) ?? [];
    arr.push(f);
    map.set(f.category, arr);
  }
  // Order: canonical CATEGORY_ORDER first, then any extras alphabetically.
  const known = CATEGORY_ORDER.filter((c) => map.has(c));
  const extras = [...map.keys()].filter((c) => !CATEGORY_ORDER.includes(c as any)).sort();
  return [...known, ...extras].map((c) => ({ category: c, fields: map.get(c)! }));
}

// ───────────────────────────────────────────────────────────────────────────
// Field → FilterControl derivation (used by FilterBar / OperationalToolbar)
// ───────────────────────────────────────────────────────────────────────────

export function deriveControl(field: EnrichedFieldDef | FieldDef): FilterControl {
  const ops = field.operators ?? [];
  switch (field.type) {
    case "boolean":
      return { kind: "boolean-yesno" };
    case "date":
      return { kind: "date-range" };
    case "number":
      return { kind: "range" };
    case "select":
      if (field.options && field.options.length > 0) {
        return { kind: "select", options: field.options };
      }
      // Fall back to free text if options aren't known yet.
      return { kind: "text" };
    case "multi-select":
    case "array-contains":
      if (field.options && field.options.length > 0) {
        return { kind: "multi-badge", options: field.options, op: ops.includes("contains") ? "contains" : "overlaps" };
      }
      return { kind: "text" };
    case "uuid":
      return { kind: "text" };
    case "text":
    default:
      return { kind: "text" };
  }
}

export function toFilterFieldConfig(field: EnrichedFieldDef | FieldDef): FilterFieldConfig {
  return {
    key: field.key,
    label: field.label,
    icon: field.icon,
    control: deriveControl(field),
  };
}

export function getFilterConfigs(registry: FieldRegistry, opts?: DiscoverOpts): FilterFieldConfig[] {
  return getFilterableFields(registry, opts).map(toFilterFieldConfig);
}

// ───────────────────────────────────────────────────────────────────────────
// Client-side filter evaluation
// Used by pages like Filters/Explorer that load rows once and filter in memory.
// ───────────────────────────────────────────────────────────────────────────

const lower = (v: any) => (typeof v === "string" ? v.toLowerCase() : v);

export function evaluateFilter(field: FieldDef, filter: AppliedFilter, row: any): boolean {
  const col = field.column.startsWith("_") ? null : field.column;
  // Synthetic clientOnly columns must be evaluated by the page-level matcher
  // (they have no real db column). Treat as "pass" here so they don't accidentally hide rows.
  if (!col) return true;

  const rawVal = row?.[col];
  const op: FilterOperator = filter.op;
  const v = filter.value;

  switch (op) {
    case "eq":
      if (field.type === "boolean") return Boolean(rawVal) === Boolean(v);
      return lower(rawVal) === lower(v);
    case "neq":
      return lower(rawVal) !== lower(v);
    case "ilike":
      if (rawVal == null || v == null || v === "") return v === "" ? true : false;
      return String(rawVal).toLowerCase().includes(String(v).toLowerCase());
    case "starts":
      if (rawVal == null) return false;
      return String(rawVal).toLowerCase().startsWith(String(v).toLowerCase());
    case "in":
      if (!Array.isArray(v) || v.length === 0) return true;
      return v.map(lower).includes(lower(rawVal));
    case "contains":
      if (!Array.isArray(v) || v.length === 0) return true;
      if (!Array.isArray(rawVal)) return false;
      return v.every((x) => rawVal.map(lower).includes(lower(x)));
    case "overlaps":
      if (!Array.isArray(v) || v.length === 0) return true;
      if (!Array.isArray(rawVal)) return false;
      return v.some((x) => rawVal.map(lower).includes(lower(x)));
    case "gte":
      return rawVal != null && Number(rawVal) >= Number(v);
    case "lte":
      return rawVal != null && Number(rawVal) <= Number(v);
    case "between": {
      // Date range coercion is already done at chip → server projection time
      // ({ min, max } iso-strings). Numbers come through as { min, max } too.
      if (!v) return true;
      const { min, max } = v;
      if (field.type === "date") {
        const t = rawVal ? new Date(rawVal).getTime() : NaN;
        if (Number.isNaN(t)) return false;
        if (min != null && t < new Date(min).getTime()) return false;
        if (max != null && t > new Date(max).getTime()) return false;
        return true;
      }
      const n = Number(rawVal);
      if (Number.isNaN(n)) return false;
      if (min != null && n < Number(min)) return false;
      if (max != null && n > Number(max)) return false;
      return true;
    }
    case "is_null":
      return rawVal == null;
    case "not_null":
      return rawVal != null;
  }
}

export function evaluateAllFilters(
  registry: FieldRegistry,
  filters: AppliedFilter[],
  row: any,
): boolean {
  for (const f of filters) {
    const field = registry.fields[f.field];
    if (!field) continue;
    if (!evaluateFilter(field, f, row)) return false;
  }
  return true;
}

// ───────────────────────────────────────────────────────────────────────────
// Convenience: turn a raw filter value into a chip-display string
// ───────────────────────────────────────────────────────────────────────────

import { getCachedVocab } from "./vocabResolver";

/** Friendly operator phrase for chip rendering. */
export function operatorWord(op: FilterOperator, field?: FieldDef): string {
  switch (op) {
    case "eq":       return "is";
    case "neq":      return "is not";
    case "ilike":    return "contains";
    case "starts":   return "starts with";
    case "in":       return "is any of";
    case "contains": return "includes";
    case "overlaps": return "any of";
    case "gte":      return "at least";
    case "lte":      return "at most";
    case "between":  return field?.type === "date" ? "within" : "between";
    case "is_null":  return "is empty";
    case "not_null": return "is set";
  }
}

export function formatFilterValue(field: FieldDef, value: any): string {
  if (value == null || value === "") return "any";
  const unit = field.unit ?? "";
  switch (field.type) {
    case "boolean":
      return value === true || value === "yes" ? "Yes" : "No";
    case "date": {
      const r = resolveDateRange(value as DateRangeValue | null);
      if (!r) return "any";
      return `${r.from.toISOString().slice(0, 10)} → ${r.to.toISOString().slice(0, 10)}`;
    }
    case "number": {
      const { min, max } = value || {};
      const fmt = (v: any) => `${unit}${Number(v).toLocaleString()}`;
      if (min != null && min !== "" && max != null && max !== "") return `${fmt(min)}–${fmt(max)}`;
      if (min != null && min !== "") return `${fmt(min)}+`;
      if (max != null && max !== "") return `≤ ${fmt(max)}`;
      return "any";
    }
    case "multi-select":
    case "array-contains":
      if (Array.isArray(value)) {
        const vocab = field.vocabSource ? getCachedVocab(field.vocabSource) : (field.options ?? []);
        const labels = value.map((v) => vocab.find((o) => o.value === v)?.label ?? String(v));
        return labels.length <= 2 ? labels.join(", ") : `${labels.slice(0, 2).join(", ")} +${labels.length - 2}`;
      }
      return String(value);
    default: {
      const vocab = field.vocabSource ? getCachedVocab(field.vocabSource) : (field.options ?? []);
      const opt = vocab.find((o) => o.value === value);
      return opt?.label ?? String(value);
    }
  }
}

