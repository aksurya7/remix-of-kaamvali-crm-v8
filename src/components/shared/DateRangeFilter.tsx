// Phase C.3.1 — Canonical operational DateRangeFilter
// Google Ads–style layout: presets on the LEFT, calendar on the RIGHT.
// ONE shared component used everywhere a date range is filtered.
//
// Drop-in usage:
//   <DateRangeFilter value={range} onChange={setRange} />
//
// Composes cleanly with:
//   - FieldRegistry  (control kind: "date-range" added to FilterBar / OperationalToolbar)
//   - useEntityList  (call toBetweenFilter(field, value) to emit a canonical AppliedFilter)
//   - URL sync       (serializeDateRange / parseDateRange)
//   - Compare mode   (architecture is already in the value shape)

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { CalendarIcon, X, GitCompareArrows } from "lucide-react";
import { format, parseISO, isValid, formatISO } from "date-fns";
import { cn } from "@/lib/utils";
import {
  DATE_RANGE_PRESETS,
  DEFAULT_DATE_RANGE,
  formatDateRangeShort,
  resolveCompareRange,
  resolveDateRange,
  type DateRangeValue,
  type DateRangePreset,
  type CompareMode,
} from "@/lib/filters/dateRange";

interface Props {
  value: DateRangeValue | null;
  onChange: (v: DateRangeValue | null) => void;
  /** Show the compact chip-style trigger (default). Set false to render inline. */
  trigger?: "chip" | "inline";
  /** Override trigger label. */
  label?: string;
  /** Enable compare-period toggle (architecture is ready everywhere; UI opt-in). */
  enableCompare?: boolean;
  /** Allow clearing back to null (otherwise falls back to DEFAULT_DATE_RANGE). */
  clearable?: boolean;
  className?: string;
  align?: "start" | "center" | "end";
}

const COMPARE_OPTS: { key: CompareMode; label: string }[] = [
  { key: "none", label: "No compare" },
  { key: "previous_period", label: "Previous period" },
  { key: "previous_year", label: "Previous year" },
  { key: "custom", label: "Custom range" },
];

export default function DateRangeFilter({
  value,
  onChange,
  trigger = "chip",
  label,
  enableCompare = false,
  clearable = false,
  className,
  align = "start",
}: Props) {
  const [open, setOpen] = useState(false);
  const current = value ?? DEFAULT_DATE_RANGE;
  const [draft, setDraft] = useState<DateRangeValue>(current);

  // Reset draft whenever popover (re)opens or external value changes.
  useEffect(() => {
    if (open) setDraft(current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const resolved = useMemo(() => resolveDateRange(draft), [draft]);
  const resolvedCompare = useMemo(() => resolveCompareRange(draft), [draft]);

  const setPreset = (p: DateRangePreset) => {
    if (p === "custom") {
      const today = formatISO(new Date(), { representation: "date" });
      setDraft({
        preset: "custom",
        from: draft.from ?? today,
        to: draft.to ?? today,
        compare: draft.compare,
      });
    } else {
      setDraft({ preset: p, compare: draft.compare });
    }
  };

  const apply = () => {
    onChange(draft);
    setOpen(false);
  };

  const cancel = () => {
    setDraft(current);
    setOpen(false);
  };

  const clear = () => {
    onChange(null);
    setOpen(false);
  };

  const triggerLabel = label ?? formatDateRangeShort(value);

  const TriggerEl =
    trigger === "inline" ? (
      <Button variant="ghost" size="sm" className={cn("h-8 gap-1 text-xs", className)}>
        <CalendarIcon className="h-3.5 w-3.5" />
        {triggerLabel}
      </Button>
    ) : (
      <Button
        variant="outline"
        size="sm"
        className={cn(
          "h-8 gap-1.5 text-xs",
          value && value.preset !== "all_time" && "border-primary/30 bg-primary/5",
          className,
        )}
      >
        <CalendarIcon className="h-3.5 w-3.5" />
        <span className="font-medium">{triggerLabel}</span>
        {draft.compare && draft.compare.mode !== "none" && (
          <span className="ml-1 rounded bg-muted px-1 text-[9px] uppercase tracking-wide text-muted-foreground">
            vs
          </span>
        )}
      </Button>
    );

  // Calendar selection (range mode)
  const rangeSelection =
    draft.preset === "custom" && draft.from && draft.to
      ? { from: parseISO(draft.from), to: parseISO(draft.to) }
      : resolved
      ? { from: resolved.from, to: resolved.to }
      : undefined;

  const compareSelection =
    draft.compare?.mode === "custom" && draft.compare.from && draft.compare.to
      ? { from: parseISO(draft.compare.from), to: parseISO(draft.compare.to) }
      : undefined;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{TriggerEl}</PopoverTrigger>
      <PopoverContent
        align={align}
        className="w-[640px] max-w-[95vw] p-0"
      >
        <div className="flex flex-col sm:flex-row">
          {/* LEFT — presets */}
          <div className="flex w-full shrink-0 flex-row gap-1 overflow-x-auto border-b border-border bg-muted/30 p-2 sm:w-44 sm:flex-col sm:overflow-visible sm:border-b-0 sm:border-r">
            {DATE_RANGE_PRESETS.map((p) => {
              const on = draft.preset === p.key;
              return (
                <button
                  key={p.key}
                  onClick={() => setPreset(p.key)}
                  className={cn(
                    "shrink-0 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors",
                    on
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {/* RIGHT — calendar + custom inputs + compare */}
          <div className="flex-1 p-3">
            <div className="mb-2 flex items-center justify-between">
              <div className="text-[11px] font-medium text-muted-foreground">
                {resolved
                  ? `${format(resolved.from, "dd MMM yyyy")} – ${format(resolved.to, "dd MMM yyyy")}`
                  : "All time"}
              </div>
              {enableCompare && (
                <div className="flex items-center gap-1">
                  <GitCompareArrows className="h-3 w-3 text-muted-foreground" />
                  <select
                    value={draft.compare?.mode ?? "none"}
                    onChange={(e) => {
                      const mode = e.target.value as CompareMode;
                      setDraft({
                        ...draft,
                        compare: mode === "none" ? undefined : { ...draft.compare, mode },
                      });
                    }}
                    className="h-6 rounded border border-border bg-background px-1 text-[11px]"
                  >
                    {COMPARE_OPTS.map((o) => (
                      <option key={o.key} value={o.key}>{o.label}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <Calendar
              mode="range"
              numberOfMonths={2}
              selected={rangeSelection as any}
              onSelect={(range: any) => {
                if (range?.from && range?.to) {
                  setDraft({
                    preset: "custom",
                    from: formatISO(range.from, { representation: "date" }),
                    to: formatISO(range.to, { representation: "date" }),
                    compare: draft.compare,
                  });
                } else if (range?.from) {
                  const iso = formatISO(range.from, { representation: "date" });
                  setDraft({
                    preset: "custom",
                    from: iso,
                    to: iso,
                    compare: draft.compare,
                  });
                }
              }}
              className="p-0 pointer-events-auto"
            />

            {enableCompare && draft.compare?.mode === "custom" && (
              <div className="mt-2 rounded-md border border-dashed border-border p-2">
                <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Compare to
                </p>
                <Calendar
                  mode="range"
                  numberOfMonths={1}
                  selected={compareSelection as any}
                  onSelect={(range: any) => {
                    if (range?.from && range?.to) {
                      setDraft({
                        ...draft,
                        compare: {
                          mode: "custom",
                          from: formatISO(range.from, { representation: "date" }),
                          to: formatISO(range.to, { representation: "date" }),
                        },
                      });
                    }
                  }}
                  className="p-0 pointer-events-auto"
                />
              </div>
            )}

            {enableCompare && resolvedCompare && draft.compare?.mode !== "custom" && (
              <p className="mt-2 text-[10px] text-muted-foreground">
                Comparing to {format(resolvedCompare.from, "dd MMM")} – {format(resolvedCompare.to, "dd MMM yyyy")}
              </p>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-border bg-muted/20 px-3 py-2">
          <div className="flex items-center gap-1">
            {clearable && value && (
              <Button
                size="sm"
                variant="ghost"
                className="h-7 gap-1 text-xs text-muted-foreground hover:text-destructive"
                onClick={clear}
              >
                <X className="h-3 w-3" /> Clear
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={cancel}>
              Cancel
            </Button>
            <Button size="sm" className="h-7 text-xs" onClick={apply}>
              Apply
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

// Re-export the canonical helpers so consumers only need one import path.
export { toBetweenFilter, resolveDateRange, formatDateRangeShort, DEFAULT_DATE_RANGE } from "@/lib/filters/dateRange";
export type { DateRangeValue } from "@/lib/filters/dateRange";
