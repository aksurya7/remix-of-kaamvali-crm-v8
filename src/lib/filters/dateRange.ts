// Phase C.3.1 — Canonical operational date-range system
// ONE shared model for date ranges across the entire CRM.
//
// Plumbing contract:
//   - DateRangeValue is the single state shape (preset + optional from/to + optional compare)
//   - resolveDateRange(value) → concrete { from, to } Date pair
//   - toBetweenFilter(field, value) → AppliedFilter { op: "between", value: { min, max } }
//   - Compatible with QueryBuilder ("between" → gte/lte on column)
//   - URL-serializable via serializeDateRange / parseDateRange (canonical "preset" or "custom:from..to")
//
// The actual picker UI lives in components/shared/DateRangeFilter.tsx and consumes this module only.

import {
  endOfDay, endOfMonth, endOfWeek,
  startOfDay, startOfMonth, startOfWeek,
  subDays, subMonths,
  formatISO, format, parseISO, isValid,
  differenceInCalendarDays,
} from "date-fns";
import type { AppliedFilter } from "./types";

export type DateRangePreset =
  | "today"
  | "yesterday"
  | "this_week"
  | "last_7"
  | "last_14"
  | "last_30"
  | "this_month"
  | "last_month"
  | "all_time"
  | "custom";

export type CompareMode = "none" | "previous_period" | "previous_year" | "custom";

export interface DateRangeValue {
  preset: DateRangePreset;
  /** Only used when preset === "custom" (ISO date strings, day-precision). */
  from?: string;
  to?: string;
  /** Optional comparison range (architecture only; not yet visualised everywhere). */
  compare?: {
    mode: CompareMode;
    from?: string;
    to?: string;
  };
}

export interface ResolvedRange {
  from: Date;
  to: Date;
}

// ───────────────────────────────────────────────────────────────────────────
// Preset catalogue — single source of truth for labels + ordering
// ───────────────────────────────────────────────────────────────────────────

export interface PresetDef {
  key: DateRangePreset;
  label: string;
  /** Returns concrete [from, to] (start-of-day → end-of-day). null = unbounded. */
  resolve: () => ResolvedRange | null;
}

const startToday = () => startOfDay(new Date());
const endToday = () => endOfDay(new Date());

export const DATE_RANGE_PRESETS: PresetDef[] = [
  { key: "today",       label: "Today",        resolve: () => ({ from: startToday(), to: endToday() }) },
  { key: "yesterday",   label: "Yesterday",    resolve: () => {
      const d = subDays(new Date(), 1);
      return { from: startOfDay(d), to: endOfDay(d) };
  }},
  { key: "this_week",   label: "This week",    resolve: () => ({
      from: startOfWeek(new Date(), { weekStartsOn: 1 }),
      to: endToday(),
  })},
  { key: "last_7",      label: "Last 7 days",  resolve: () => ({ from: startOfDay(subDays(new Date(), 6)), to: endToday() }) },
  { key: "last_14",     label: "Last 14 days", resolve: () => ({ from: startOfDay(subDays(new Date(), 13)), to: endToday() }) },
  { key: "last_30",     label: "Last 30 days", resolve: () => ({ from: startOfDay(subDays(new Date(), 29)), to: endToday() }) },
  { key: "this_month",  label: "This month",   resolve: () => ({ from: startOfMonth(new Date()), to: endToday() }) },
  { key: "last_month",  label: "Last month",   resolve: () => {
      const d = subMonths(new Date(), 1);
      return { from: startOfMonth(d), to: endOfMonth(d) };
  }},
  { key: "all_time",    label: "All time",     resolve: () => null },
  { key: "custom",      label: "Custom range", resolve: () => null }, // resolved from value.from/to
];

export const PRESET_LABELS: Record<DateRangePreset, string> = Object.fromEntries(
  DATE_RANGE_PRESETS.map((p) => [p.key, p.label]),
) as Record<DateRangePreset, string>;

// ───────────────────────────────────────────────────────────────────────────
// Defaults & helpers
// ───────────────────────────────────────────────────────────────────────────

export const DEFAULT_DATE_RANGE: DateRangeValue = { preset: "last_30" };
export const ALL_TIME: DateRangeValue = { preset: "all_time" };

export function resolveDateRange(value: DateRangeValue | null | undefined): ResolvedRange | null {
  if (!value) return null;
  if (value.preset === "all_time") return null;
  if (value.preset === "custom") {
    const f = value.from ? parseISO(value.from) : null;
    const t = value.to ? parseISO(value.to) : null;
    if (!f || !t || !isValid(f) || !isValid(t)) return null;
    return { from: startOfDay(f), to: endOfDay(t) };
  }
  const def = DATE_RANGE_PRESETS.find((p) => p.key === value.preset);
  return def?.resolve() ?? null;
}

/** Resolve the compare range. Defaults: previous_period = same duration immediately before. */
export function resolveCompareRange(value: DateRangeValue | null | undefined): ResolvedRange | null {
  if (!value?.compare || value.compare.mode === "none") return null;
  const base = resolveDateRange(value);
  if (!base && value.compare.mode !== "custom") return null;

  if (value.compare.mode === "custom") {
    const f = value.compare.from ? parseISO(value.compare.from) : null;
    const t = value.compare.to ? parseISO(value.compare.to) : null;
    if (!f || !t || !isValid(f) || !isValid(t)) return null;
    return { from: startOfDay(f), to: endOfDay(t) };
  }

  if (!base) return null;
  const days = Math.max(1, differenceInCalendarDays(base.to, base.from) + 1);

  if (value.compare.mode === "previous_period") {
    const to = endOfDay(subDays(base.from, 1));
    const from = startOfDay(subDays(to, days - 1));
    return { from, to };
  }
  if (value.compare.mode === "previous_year") {
    const from = startOfDay(subDays(base.from, 365));
    const to = endOfDay(subDays(base.to, 365));
    return { from, to };
  }
  return null;
}

// ───────────────────────────────────────────────────────────────────────────
// AppliedFilter bridge
// ───────────────────────────────────────────────────────────────────────────

/** Emit a canonical AppliedFilter for use by useEntityList + QueryBuilder. */
export function toBetweenFilter(field: string, value: DateRangeValue | null | undefined): AppliedFilter | null {
  const r = resolveDateRange(value);
  if (!r) return null;
  return {
    field,
    op: "between",
    value: { min: formatISO(r.from), max: formatISO(r.to) },
  };
}

export function isDateRangeEmpty(value: DateRangeValue | null | undefined): boolean {
  if (!value) return true;
  if (value.preset === "all_time") return true;
  if (value.preset === "custom" && (!value.from || !value.to)) return true;
  return false;
}

// ───────────────────────────────────────────────────────────────────────────
// Display
// ───────────────────────────────────────────────────────────────────────────

export function formatDateRangeShort(value: DateRangeValue | null | undefined): string {
  if (!value || value.preset === "all_time") return "All time";
  if (value.preset !== "custom") return PRESET_LABELS[value.preset];
  const r = resolveDateRange(value);
  if (!r) return "Custom range";
  return `${format(r.from, "dd MMM")} – ${format(r.to, "dd MMM yyyy")}`;
}

// ───────────────────────────────────────────────────────────────────────────
// URL serialization
// ───────────────────────────────────────────────────────────────────────────

/** "last_30" | "custom:2025-01-01..2025-01-31" | "all_time" */
export function serializeDateRange(value: DateRangeValue | null | undefined): string | null {
  if (!value || value.preset === "all_time") return null;
  if (value.preset === "custom") {
    if (!value.from || !value.to) return null;
    return `custom:${value.from}..${value.to}`;
  }
  return value.preset;
}

export function parseDateRange(s: string | null | undefined): DateRangeValue | null {
  if (!s) return null;
  if (s.startsWith("custom:")) {
    const [from, to] = s.slice(7).split("..");
    if (!from || !to) return null;
    return { preset: "custom", from, to };
  }
  const known = DATE_RANGE_PRESETS.find((p) => p.key === s);
  return known ? { preset: known.key } : null;
}
