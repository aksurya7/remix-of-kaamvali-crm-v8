// Phase C.3.2 — Registry-driven Filters section
// Generates the entire filter UX from a FieldRegistry: grouped searchable
// picker + active chips with inline editors. Future fields appear automatically.

import { useMemo, useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, X, Search, Filter, Sparkles } from "lucide-react";
import DateRangeFilter from "@/components/shared/DateRangeFilter";
import {
  getFilterableFields,
  groupByCategory,
  formatFilterValue,
  type EnrichedFieldDef,
} from "@/lib/filters/discover";
import type { AppliedFilter, FieldRegistry, FilterOperator } from "@/lib/filters/types";
import type { DateRangeValue } from "@/lib/filters/dateRange";
import { cn } from "@/lib/utils";

interface Props {
  registry: FieldRegistry;
  filters: AppliedFilter[];
  onChange: (next: AppliedFilter[]) => void;
}

function defaultOpFor(field: EnrichedFieldDef): FilterOperator {
  const allowed = field.operators ?? [];
  if (field.type === "date") return "between";
  if (field.type === "number") return allowed.includes("between") ? "between" : (allowed[0] ?? "eq");
  if (field.type === "boolean") return "eq";
  if (field.type === "multi-select" || field.type === "array-contains") {
    return allowed.includes("contains") ? "contains" : (allowed.includes("overlaps") ? "overlaps" : "in");
  }
  if (field.type === "select") return "eq";
  if (field.type === "text") return allowed.includes("ilike") ? "ilike" : "eq";
  return allowed[0] ?? "eq";
}

function defaultValueFor(field: EnrichedFieldDef): any {
  switch (field.type) {
    case "boolean": return true;
    case "number": return { min: "", max: "" };
    case "date": return null;
    case "multi-select":
    case "array-contains": return [];
    default: return "";
  }
}

// ───────────────────────────────────────────────────────────────────────────
// Picker — grouped searchable list
// ───────────────────────────────────────────────────────────────────────────

function FilterPicker({
  registry,
  activeKeys,
  onPick,
}: { registry: FieldRegistry; activeKeys: Set<string>; onPick: (f: EnrichedFieldDef) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const groups = useMemo(() => {
    const fields = getFilterableFields(registry, { excludeHidden: true })
      .filter((f) => !activeKeys.has(f.key));
    return groupByCategory(fields);
  }, [registry, activeKeys]);

  const visibleGroups = useMemo(() => {
    const lq = q.toLowerCase().trim();
    if (!lq) return groups;
    return groups
      .map((g) => ({ ...g, fields: g.fields.filter((f) => f.label.toLowerCase().includes(lq) || f.key.toLowerCase().includes(lq)) }))
      .filter((g) => g.fields.length > 0);
  }, [groups, q]);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 30);
    else setQ("");
  }, [open]);

  const flat = visibleGroups.flatMap((g) => g.fields);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs">
          <Plus className="h-3 w-3" /> Add Filter
          <Sparkles className="h-3 w-3 text-primary/60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-0" align="start">
        <div className="border-b p-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-muted-foreground" />
            <Input
              ref={inputRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search any field..."
              className="h-7 pl-7 text-xs"
              onKeyDown={(e) => {
                if (e.key === "Enter" && flat[0]) { onPick(flat[0]); setOpen(false); }
                if (e.key === "Escape") setOpen(false);
              }}
            />
          </div>
        </div>
        <div className="max-h-80 overflow-y-auto p-1">
          {visibleGroups.length === 0 ? (
            <p className="px-2 py-4 text-center text-xs text-muted-foreground">No matching fields</p>
          ) : (
            visibleGroups.map((g) => (
              <div key={g.category} className="mb-1.5">
                <p className="px-2 pb-1 pt-1.5 text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {g.category}
                </p>
                {g.fields.map((f) => (
                  <button
                    key={f.key}
                    onClick={() => { onPick(f); setOpen(false); }}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs hover:bg-accent"
                  >
                    {f.icon && <span className="w-4 text-center">{f.icon}</span>}
                    <span className="flex-1">{f.label}</span>
                    <span className="text-[9px] uppercase text-muted-foreground/60">{f.type}</span>
                  </button>
                ))}
              </div>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

// ───────────────────────────────────────────────────────────────────────────
// Inline editor for a single chip
// ───────────────────────────────────────────────────────────────────────────

function FilterEditor({ field, value, onChange }: { field: EnrichedFieldDef; value: any; onChange: (v: any) => void }) {
  switch (field.type) {
    case "boolean":
      return (
        <Select value={value === true ? "yes" : value === false ? "no" : ""} onValueChange={(v) => onChange(v === "yes")}>
          <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Any" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="yes">Yes</SelectItem>
            <SelectItem value="no">No</SelectItem>
          </SelectContent>
        </Select>
      );
    case "date":
      return <DateRangeFilter value={value as DateRangeValue | null} onChange={onChange} clearable />;
    case "number":
      return (
        <div className="flex items-center gap-1.5">
          <Input type="number" placeholder="Min" value={value?.min ?? ""} onChange={(e) => onChange({ ...value, min: e.target.value })} className="h-8 w-24 text-xs" />
          <span className="text-xs text-muted-foreground">to</span>
          <Input type="number" placeholder="Max" value={value?.max ?? ""} onChange={(e) => onChange({ ...value, max: e.target.value })} className="h-8 w-24 text-xs" />
        </div>
      );
    case "select":
      if (field.options && field.options.length > 0) {
        return (
          <Select value={value || ""} onValueChange={onChange}>
            <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Choose..." /></SelectTrigger>
            <SelectContent>
              {field.options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
            </SelectContent>
          </Select>
        );
      }
      return <Input autoFocus value={value || ""} onChange={(e) => onChange(e.target.value)} className="h-8 text-xs" placeholder="Value..." />;
    case "multi-select":
    case "array-contains": {
      const arr = (value as string[]) || [];
      if (field.options && field.options.length > 0) {
        return (
          <div className="flex flex-wrap gap-1">
            {field.options.map((o) => {
              const sel = arr.includes(o.value);
              return (
                <Badge key={o.value} variant={sel ? "default" : "outline"} className="cursor-pointer text-[10px]"
                  onClick={() => onChange(sel ? arr.filter((v) => v !== o.value) : [...arr, o.value])}>
                  {o.label}
                </Badge>
              );
            })}
          </div>
        );
      }
      return <Input autoFocus value={arr.join(", ")} onChange={(e) => onChange(e.target.value.split(",").map((s) => s.trim()).filter(Boolean))} className="h-8 text-xs" placeholder="Comma-separated..." />;
    }
    default:
      return <Input autoFocus value={value || ""} onChange={(e) => onChange(e.target.value)} className="h-8 text-xs" placeholder="Type to filter..." />;
  }
}

function FilterChip({ field, filter, onChange, onRemove }: { field: EnrichedFieldDef; filter: AppliedFilter; onChange: (v: any) => void; onRemove: () => void }) {
  const [open, setOpen] = useState(false);
  // Auto-open new (empty) chips so the user can enter a value immediately.
  useEffect(() => {
    const empty = filter.value === "" || filter.value == null ||
      (Array.isArray(filter.value) && filter.value.length === 0) ||
      (field.type === "number" && !filter.value?.min && !filter.value?.max);
    if (empty) setOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button className={cn(
          "group inline-flex h-7 items-center gap-1 rounded-md border bg-card px-2 text-xs transition-colors",
          "border-primary/30 bg-primary/5 text-foreground hover:bg-primary/10",
        )}>
          {field.icon && <span className="text-[11px]">{field.icon}</span>}
          <span className="font-medium">{field.label}</span>
          <span className="text-muted-foreground">·</span>
          <span className="max-w-[160px] truncate">{formatFilterValue(field, filter.value)}</span>
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => { e.stopPropagation(); onRemove(); }}
            onKeyDown={(e) => { if (e.key === "Enter") { e.stopPropagation(); onRemove(); } }}
            className="ml-0.5 rounded-sm p-0.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            aria-label={`Remove ${field.label} filter`}
          >
            <X className="h-3 w-3" />
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-3" align="start">
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{field.label}</p>
        <FilterEditor field={field} value={filter.value} onChange={onChange} />
        <div className="mt-3 flex justify-end gap-2">
          <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={onRemove}>Remove</Button>
          <Button size="sm" className="h-7 text-xs" onClick={() => setOpen(false)}>Done</Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

// ───────────────────────────────────────────────────────────────────────────
// Main
// ───────────────────────────────────────────────────────────────────────────

export default function RegistryFilterSection({ registry, filters, onChange }: Props) {
  const fieldByKey = useMemo(() => {
    const all = getFilterableFields(registry, { excludeHidden: true });
    return Object.fromEntries(all.map((f) => [f.key, f]));
  }, [registry]);

  const activeKeys = new Set(filters.map((f) => f.field));

  const addFilter = (f: EnrichedFieldDef) => {
    onChange([...filters, { field: f.key, op: defaultOpFor(f), value: defaultValueFor(f) }]);
  };

  const updateValue = (key: string, v: any) => {
    onChange(filters.map((f) => f.field === key ? { ...f, value: v } : f));
  };

  const removeFilter = (key: string) => onChange(filters.filter((f) => f.field !== key));

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        <Filter className="h-3 w-3" /> Filters
      </span>
      {filters.map((f) => {
        const field = fieldByKey[f.field];
        if (!field) return null;
        return (
          <FilterChip
            key={f.field}
            field={field}
            filter={f}
            onChange={(v) => updateValue(f.field, v)}
            onRemove={() => removeFilter(f.field)}
          />
        );
      })}
      <FilterPicker registry={registry} activeKeys={activeKeys} onPick={addFilter} />
    </div>
  );
}
