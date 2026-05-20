// Phase C.3 — Operational Filter Toolbar
// Compact, dense, one-row operational control center for canonical list pages.
// Inspired by Airtable / HubSpot / TeleCRM.
//
// Composes:
//   [Search] [Quick Pills...] [Active Chips...] [+ Filter] | [Views ▾] [Cols ▾] [Sort ▾] [Clear]
//
// Reuses canonical infrastructure:
//   - FieldRegistry validates every filter key
//   - AppliedFilter[] is the single state shape
//   - Operator + value coercion matches FilterBar's `projectFilters` helper
//
// Stays UI-only: pages still own search/filters state and pass them in.
import { useMemo, useState, useRef, useEffect, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import SmartSelect from "@/components/SmartSelect";
import {
  Plus, X, Search, Bookmark, Columns3, ArrowUpDown, Trash2, Check,
  ChevronDown, Save, Filter,
} from "lucide-react";
import type { AppliedFilter, FieldRegistry } from "@/lib/filters/types";
import type { FilterControl, FilterFieldConfig } from "./FilterBar";
import { useSavedViews, type SavedView } from "@/hooks/useSavedViews";
import type { ColumnDef } from "@/hooks/useColumnPrefs";
import DateRangeFilter from "./DateRangeFilter";
import {
  formatDateRangeShort,
  isDateRangeEmpty,
  resolveDateRange,
  type DateRangeValue,
} from "@/lib/filters/dateRange";
import { formatISO } from "date-fns";
import { cn } from "@/lib/utils";
import { useDeleteConfirm } from "@/hooks/useDeleteConfirm";

// ───────────────────────────────────────────────────────────────────────────
// Quick filter definitions
// ───────────────────────────────────────────────────────────────────────────

export interface QuickFilterDef {
  /** Registry field key. */
  key: string;
  label?: string;
  icon?: string;
  /** "single" maps to eq; "multi" maps to in. */
  mode: "single" | "multi";
  options: { value: string; label: string; icon?: string; tone?: "success" | "warn" | "danger" | "info" }[];
}

export interface SortOption {
  label: string;
  column: string;
  ascending: boolean;
}

// ───────────────────────────────────────────────────────────────────────────
// Helpers — operator defaults & value formatting (mirrors FilterBar contract)
// ───────────────────────────────────────────────────────────────────────────

function defaultOp(control: FilterControl) {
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
    case "date-range":  return null;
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

function formatChipValue(cfg: FilterFieldConfig, value: any): string {
  const { control } = cfg;
  if (isEmpty(control, value)) return "any";
  switch (control.kind) {
    case "text":
      return `"${value}"`;
    case "select":
    case "smart-select": {
      const opts = (control as any).options as { value: string; label: string }[] | undefined;
      const m = opts?.find((o) => o.value === value);
      return m?.label ?? String(value);
    }
    case "multi-badge": {
      const arr = value as string[];
      if (arr.length === 1) {
        return control.options.find((o) => o.value === arr[0])?.label ?? arr[0];
      }
      return `${arr.length} selected`;
    }
    case "range": {
      const { min, max } = value || {};
      if (min !== "" && min != null && max !== "" && max != null) return `${min} – ${max}`;
      if (min !== "" && min != null) return `≥ ${min}`;
      if (max !== "" && max != null) return `≤ ${max}`;
      return "any";
    }
    case "boolean-yesno":
      return value === "yes" || value === true ? "Yes" : "No";
    case "date-range":
      return formatDateRangeShort(value as DateRangeValue | null);
  }
}

function coerceForServer(control: FilterControl, value: any): any {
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

/** Convert raw filters → server-ready (drops empties, coerces). */
export function projectOperationalFilters(
  configs: FilterFieldConfig[],
  filters: AppliedFilter[],
): AppliedFilter[] {
  const byKey = Object.fromEntries(configs.map((c) => [c.key, c]));
  return filters
    .map((f) => {
      const cfg = byKey[f.field];
      if (!cfg) return null;
      if (isEmpty(cfg.control, f.value)) return null;
      return { field: f.field, op: defaultOp(cfg.control), value: coerceForServer(cfg.control, f.value) };
    })
    .filter(Boolean) as AppliedFilter[];
}

// ───────────────────────────────────────────────────────────────────────────
// Inline control renderer (chip-edit popover + add-filter popover)
// ───────────────────────────────────────────────────────────────────────────

interface ControlRendererProps {
  cfg: FilterFieldConfig;
  value: any;
  onChange: (v: any) => void;
}

function ControlRenderer({ cfg, value, onChange }: ControlRendererProps) {
  const { control } = cfg;
  switch (control.kind) {
    case "text":
      return (
        <Input
          autoFocus
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          className="h-8 text-xs"
          placeholder="Type to filter..."
        />
      );
    case "select":
      return (
        <Select value={value || ""} onValueChange={onChange}>
          <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Choose..." /></SelectTrigger>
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
                  onChange(sel ? arr.filter((v) => v !== o.value) : [...arr, o.value])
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
            onChange={(e) => onChange({ ...value, min: e.target.value })}
            className="h-8 w-24 text-xs"
          />
          <span className="text-xs text-muted-foreground">to</span>
          <Input
            type="number"
            placeholder="Max"
            value={value?.max ?? ""}
            onChange={(e) => onChange({ ...value, max: e.target.value })}
            className="h-8 w-24 text-xs"
          />
        </div>
      );
    case "boolean-yesno":
      return (
        <Select value={value || ""} onValueChange={onChange}>
          <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Any" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="yes">Yes</SelectItem>
            <SelectItem value="no">No</SelectItem>
          </SelectContent>
        </Select>
      );
    case "smart-select":
      return (
        <SmartSelect
          fieldName={control.fieldName}
          value={value || ""}
          onChange={onChange}
          placeholder="Select..."
        />
      );
    case "date-range":
      return (
        <DateRangeFilter
          value={(value as DateRangeValue | null) ?? null}
          onChange={onChange}
          enableCompare={control.enableCompare}
          clearable
        />
      );
  }
}

// ───────────────────────────────────────────────────────────────────────────
// Compact filter chip with inline-edit popover
// ───────────────────────────────────────────────────────────────────────────

interface FilterChipProps {
  cfg: FilterFieldConfig;
  registryLabel: string;
  value: any;
  onChange: (v: any) => void;
  onRemove: () => void;
}

function FilterChip({ cfg, registryLabel, value, onChange, onRemove }: FilterChipProps) {
  const [open, setOpen] = useState(false);
  const empty = isEmpty(cfg.control, value);

  // Open immediately when a brand-new empty chip is added.
  useEffect(() => {
    if (empty) setOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          className={cn(
            "group inline-flex h-7 items-center gap-1 rounded-md border bg-card px-2 text-xs transition-colors",
            empty
              ? "border-dashed border-muted-foreground/40 text-muted-foreground"
              : "border-primary/30 bg-primary/5 text-foreground hover:bg-primary/10",
          )}
        >
          {cfg.icon && <span className="text-[11px]">{cfg.icon}</span>}
          <span className="font-medium">{cfg.label ?? registryLabel}</span>
          <span className="text-muted-foreground">·</span>
          <span className="max-w-[140px] truncate">{formatChipValue(cfg, value)}</span>
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => { e.stopPropagation(); onRemove(); }}
            onKeyDown={(e) => { if (e.key === "Enter") { e.stopPropagation(); onRemove(); } }}
            className="ml-0.5 rounded-sm p-0.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            aria-label={`Remove ${cfg.label ?? registryLabel} filter`}
          >
            <X className="h-3 w-3" />
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-3" align="start">
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          {cfg.label ?? registryLabel}
        </p>
        <ControlRenderer cfg={cfg} value={value} onChange={onChange} />
        <div className="mt-3 flex justify-end gap-2">
          <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={onRemove}>
            Remove
          </Button>
          <Button size="sm" className="h-7 text-xs" onClick={() => setOpen(false)}>
            Done
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

// ───────────────────────────────────────────────────────────────────────────
// Add Filter — searchable field selector
// ───────────────────────────────────────────────────────────────────────────

interface AddFilterMenuProps {
  registry: FieldRegistry;
  available: FilterFieldConfig[];
  onPick: (cfg: FilterFieldConfig) => void;
}

function AddFilterMenu({ registry, available, onPick }: AddFilterMenuProps) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 30);
    else setQ("");
  }, [open]);

  const filtered = useMemo(() => {
    const lq = q.toLowerCase().trim();
    if (!lq) return available;
    return available.filter((c) =>
      (c.label ?? registry.fields[c.key]?.label ?? c.key).toLowerCase().includes(lq),
    );
  }, [q, available, registry]);

  if (available.length === 0) return null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 gap-1 text-xs">
          <Plus className="h-3 w-3" /> Filter
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-60 p-0" align="start">
        <div className="border-b p-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-muted-foreground" />
            <Input
              ref={inputRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search fields..."
              className="h-7 pl-7 text-xs"
              onKeyDown={(e) => {
                if (e.key === "Enter" && filtered[0]) {
                  onPick(filtered[0]);
                  setOpen(false);
                }
                if (e.key === "Escape") setOpen(false);
              }}
            />
          </div>
        </div>
        <div className="max-h-72 overflow-y-auto p-1">
          {filtered.length === 0 ? (
            <p className="px-2 py-3 text-center text-xs text-muted-foreground">No matching fields</p>
          ) : (
            filtered.map((c) => (
              <button
                key={c.key}
                onClick={() => { onPick(c); setOpen(false); }}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs hover:bg-accent"
              >
                {c.icon && <span>{c.icon}</span>}
                <span>{c.label ?? registry.fields[c.key]?.label ?? c.key}</span>
              </button>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

// ───────────────────────────────────────────────────────────────────────────
// Saved Views menu
// ───────────────────────────────────────────────────────────────────────────

interface SavedViewsMenuProps {
  entity: string;
  currentState: { search: string; filters: AppliedFilter[]; extra?: any };
  onApply: (view: SavedView) => void;
}

function SavedViewsMenu({ entity, currentState, onApply }: SavedViewsMenuProps) {
  const { views, saveView, deleteView } = useSavedViews(entity);
  const { confirmDelete, dialog: deleteDialog } = useDeleteConfirm();
  const [open, setOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [name, setName] = useState("");

  const hasState = !!currentState.search || currentState.filters.length > 0 ||
    (Array.isArray(currentState.extra) && currentState.extra.length > 0);

  return (
    <>
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="h-8 gap-1 text-xs">
            <Bookmark className="h-3 w-3" /> Views
            {views.length > 0 && (
              <Badge variant="secondary" className="h-4 px-1 text-[9px]">{views.length}</Badge>
            )}
            <ChevronDown className="h-3 w-3 opacity-50" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel className="text-[10px] uppercase tracking-wide text-muted-foreground">
            Saved Views
          </DropdownMenuLabel>
          {views.length === 0 ? (
            <p className="px-2 py-3 text-center text-xs text-muted-foreground">
              No saved views yet
            </p>
          ) : (
            views.map((v) => (
              <div key={v.id} className="flex items-center justify-between gap-1 px-1">
                <button
                  className="flex-1 truncate rounded-md px-2 py-1.5 text-left text-xs hover:bg-accent"
                  onClick={() => { onApply(v); setOpen(false); }}
                >
                  {v.name}
                  <span className="ml-1 text-[9px] text-muted-foreground">
                    · {v.filters.length} filter{v.filters.length !== 1 ? "s" : ""}
                  </span>
                </button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-6 w-6 text-muted-foreground hover:text-destructive"
                  onClick={async () => {
                    if (await confirmDelete({ entityName: v.name, entityType: "saved view", isPermanent: true })) deleteView(v.id);
                  }}
                  aria-label={`Delete ${v.name}`}
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            ))
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            disabled={!hasState}
            onSelect={(e) => { e.preventDefault(); setSaveOpen(true); setOpen(false); }}
          >
            <Save className="mr-2 h-3 w-3" /> Save current view
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={saveOpen} onOpenChange={(o) => { setSaveOpen(o); if (!o) setName(""); }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm">Save current view</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">
              Saves current search, filters and quick selections. Stored locally on this device.
            </p>
            <Input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Live-in Hindu maids"
              className="h-9 text-sm"
              onKeyDown={(e) => {
                if (e.key === "Enter" && name.trim()) {
                  saveView({ name: name.trim(), ...currentState });
                  setName("");
                  setSaveOpen(false);
                }
              }}
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button size="sm" variant="ghost" onClick={() => { setSaveOpen(false); setName(""); }}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={!name.trim()}
              onClick={() => {
                saveView({ name: name.trim(), ...currentState });
                setName("");
                setSaveOpen(false);
              }}
            >
              Save view
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {deleteDialog}
    </>
  );
}

// ───────────────────────────────────────────────────────────────────────────
// Columns menu
// ───────────────────────────────────────────────────────────────────────────

interface ColumnsMenuProps {
  defs: ColumnDef[];
  visible: Set<string>;
  onToggle: (id: string) => void;
}

function ColumnsMenu({ defs, visible, onToggle }: ColumnsMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 gap-1 text-xs">
          <Columns3 className="h-3 w-3" /> Columns
          <ChevronDown className="h-3 w-3 opacity-50" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel className="text-[10px] uppercase tracking-wide text-muted-foreground">
          Show columns
        </DropdownMenuLabel>
        {defs.map((d) => {
          const on = visible.has(d.id);
          return (
            <DropdownMenuItem
              key={d.id}
              onSelect={(e) => { e.preventDefault(); onToggle(d.id); }}
              className="gap-2 text-xs"
            >
              <Checkbox checked={on} className="h-3.5 w-3.5" />
              {d.icon && <span>{d.icon}</span>}
              <span className="flex-1">{d.label}</span>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// ───────────────────────────────────────────────────────────────────────────
// Sort menu
// ───────────────────────────────────────────────────────────────────────────

interface SortMenuProps {
  options: SortOption[];
  current?: { column: string; ascending: boolean } | null;
  onChange: (s: SortOption | null) => void;
}

function SortMenu({ options, current, onChange }: SortMenuProps) {
  const activeLabel =
    options.find((o) => o.column === current?.column && o.ascending === current?.ascending)?.label;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 gap-1 text-xs">
          <ArrowUpDown className="h-3 w-3" /> {activeLabel ?? "Sort"}
          <ChevronDown className="h-3 w-3 opacity-50" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {options.map((o) => {
          const on = current?.column === o.column && current?.ascending === o.ascending;
          return (
            <DropdownMenuItem key={o.label} onSelect={() => onChange(o)} className="text-xs">
              {on && <Check className="mr-2 h-3 w-3" />}
              <span className={cn("flex-1", on && "font-medium")}>{o.label}</span>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// ───────────────────────────────────────────────────────────────────────────
// Quick filter pill row
// ───────────────────────────────────────────────────────────────────────────

interface QuickPillsProps {
  defs: QuickFilterDef[];
  registry: FieldRegistry;
  filters: AppliedFilter[];
  onFiltersChange: (f: AppliedFilter[]) => void;
}

const TONE_CLASS: Record<string, string> = {
  success: "data-[on=true]:bg-success-muted data-[on=true]:text-success-muted-foreground data-[on=true]:border-success/40",
  warn:    "data-[on=true]:bg-yellow-100 data-[on=true]:text-yellow-800 data-[on=true]:border-yellow-300 dark:data-[on=true]:bg-yellow-900/40 dark:data-[on=true]:text-yellow-300",
  danger:  "data-[on=true]:bg-destructive/10 data-[on=true]:text-destructive data-[on=true]:border-destructive/30",
  info:    "data-[on=true]:bg-primary/10 data-[on=true]:text-primary data-[on=true]:border-primary/30",
};

function QuickPills({ defs, filters, onFiltersChange }: QuickPillsProps) {
  if (defs.length === 0) return null;

  const toggle = (def: QuickFilterDef, optValue: string) => {
    const existing = filters.find((f) => f.field === def.key);
    if (def.mode === "single") {
      if (existing?.value === optValue) {
        onFiltersChange(filters.filter((f) => f.field !== def.key));
      } else {
        const others = filters.filter((f) => f.field !== def.key);
        onFiltersChange([...others, { field: def.key, op: "eq", value: optValue }]);
      }
    } else {
      const cur = Array.isArray(existing?.value) ? (existing!.value as string[]) : [];
      const next = cur.includes(optValue) ? cur.filter((v) => v !== optValue) : [...cur, optValue];
      const others = filters.filter((f) => f.field !== def.key);
      if (next.length === 0) onFiltersChange(others);
      else onFiltersChange([...others, { field: def.key, op: "in", value: next }]);
    }
  };

  const isOn = (def: QuickFilterDef, optValue: string) => {
    const f = filters.find((x) => x.field === def.key);
    if (!f) return false;
    if (def.mode === "single") return f.value === optValue;
    return Array.isArray(f.value) && f.value.includes(optValue);
  };

  return (
    <div className="-mx-1 flex items-center gap-3 overflow-x-auto px-1 pb-1 scrollbar-thin">
      {defs.map((def) => (
        <div key={def.key} className="flex shrink-0 items-center gap-1">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            {def.icon && <span className="mr-0.5">{def.icon}</span>}
            {def.label ?? def.key}
          </span>
          <div className="flex items-center gap-1">
            {def.options.map((o) => {
              const on = isOn(def, o.value);
              const tone = o.tone ?? "info";
              return (
                <button
                  key={o.value}
                  data-on={on}
                  onClick={() => toggle(def, o.value)}
                  className={cn(
                    "inline-flex h-6 items-center gap-1 rounded-full border border-border bg-card px-2 text-[11px] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground",
                    TONE_CLASS[tone],
                  )}
                >
                  {o.icon && <span>{o.icon}</span>}
                  {o.label}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

// ───────────────────────────────────────────────────────────────────────────
// Main: OperationalToolbar
// ───────────────────────────────────────────────────────────────────────────

export interface OperationalToolbarProps {
  registry: FieldRegistry;
  configs: FilterFieldConfig[];

  search: string;
  onSearchChange: (s: string) => void;
  searchPlaceholder?: string;

  filters: AppliedFilter[];
  onFiltersChange: (f: AppliedFilter[]) => void;

  /** Pre-defined fast-access pills row (above chips). */
  quickFilters?: QuickFilterDef[];

  /** Slot rendered below the pills row (e.g. ServiceQuickFilter). */
  extraQuick?: ReactNode;

  /** Extra chips slot rendered alongside filter chips (e.g. service chips). */
  extraChips?: ReactNode;

  /** Whether any extra state is active — drives clear-all visibility. */
  hasExtraActive?: boolean;

  /** Clear callback for ALL state (search + filters + extra). */
  onClearAll?: () => void;

  // Saved views
  viewsEntity?: string;
  viewsExtra?: any;
  onApplyView?: (view: SavedView) => void;

  // Columns
  columnDefs?: ColumnDef[];
  visibleColumns?: Set<string>;
  onToggleColumn?: (id: string) => void;

  // Sort
  sortOptions?: SortOption[];
  currentSort?: { column: string; ascending: boolean } | null;
  onSortChange?: (s: SortOption | null) => void;
}

export default function OperationalToolbar({
  registry,
  configs,
  search,
  onSearchChange,
  searchPlaceholder = "Search...",
  filters,
  onFiltersChange,
  quickFilters = [],
  extraQuick,
  extraChips,
  hasExtraActive = false,
  onClearAll,
  viewsEntity,
  viewsExtra,
  onApplyView,
  columnDefs,
  visibleColumns,
  onToggleColumn,
  sortOptions,
  currentSort,
  onSortChange,
}: OperationalToolbarProps) {
  // Drift detection — silently drop unknown registry keys.
  const safeConfigs = useMemo(
    () => configs.filter((c) => {
      if (!registry.fields[c.key]) {
        // eslint-disable-next-line no-console
        console.warn(`[OperationalToolbar] Field "${c.key}" missing from registry "${registry.entity}"`);
        return false;
      }
      return true;
    }),
    [configs, registry],
  );

  const configByKey = useMemo(
    () => Object.fromEntries(safeConfigs.map((c) => [c.key, c])),
    [safeConfigs],
  );

  // Active filter keys (regardless of quick vs. chip origin)
  const activeKeys = new Set(filters.map((f) => f.field));

  // Available = configs not yet active (or quick filters re-shown as chips if user wants advanced edit)
  const available = safeConfigs.filter((c) => !activeKeys.has(c.key));

  // Chip filters = active filters that have a config (so they get edit popovers).
  // Quick-only fields with no config still render as a compact pill-chip below.
  const chipFilters = filters.filter((f) => configByKey[f.field]);
  const orphanFilters = filters.filter((f) => !configByKey[f.field]);

  const addFilter = (cfg: FilterFieldConfig) => {
    onFiltersChange([
      ...filters,
      { field: cfg.key, op: defaultOp(cfg.control), value: emptyValue(cfg.control) },
    ]);
  };

  const updateValue = (key: string, rawValue: any) => {
    const cfg = configByKey[key];
    if (!cfg) return;
    onFiltersChange(filters.map((f) =>
      f.field === key ? { ...f, value: rawValue, op: defaultOp(cfg.control) } : f,
    ));
  };

  const removeFilter = (key: string) => onFiltersChange(filters.filter((f) => f.field !== key));

  const hasAnyActive = !!search || filters.length > 0 || hasExtraActive;

  return (
    <div className="space-y-2">
      {/* Row 1 — compact toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[180px] flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="h-8 pl-8 text-xs"
          />
          {search && (
            <button
              onClick={() => onSearchChange("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        <AddFilterMenu registry={registry} available={available} onPick={addFilter} />

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {viewsEntity && (
            <SavedViewsMenu
              entity={viewsEntity}
              currentState={{ search, filters, extra: viewsExtra }}
              onApply={(v) => onApplyView?.(v)}
            />
          )}
          {columnDefs && visibleColumns && onToggleColumn && (
            <ColumnsMenu defs={columnDefs} visible={visibleColumns} onToggle={onToggleColumn} />
          )}
          {sortOptions && sortOptions.length > 0 && onSortChange && (
            <SortMenu options={sortOptions} current={currentSort} onChange={onSortChange} />
          )}
          {hasAnyActive && onClearAll && (
            <Button
              variant="ghost"
              size="sm"
              className="h-8 gap-1 text-xs text-muted-foreground hover:text-destructive"
              onClick={onClearAll}
            >
              <X className="h-3 w-3" /> Clear
            </Button>
          )}
        </div>
      </div>

      {/* Row 2 — quick filter pills */}
      {quickFilters.length > 0 && (
        <QuickPills
          defs={quickFilters}
          registry={registry}
          filters={filters}
          onFiltersChange={onFiltersChange}
        />
      )}

      {/* Row 3 — extra quick slot (e.g. services) */}
      {extraQuick}

      {/* Row 4 — active filter chips */}
      {(chipFilters.length > 0 || orphanFilters.length > 0 || (Array.isArray(extraChips) ? extraChips.length > 0 : !!extraChips)) && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2">
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            <Filter className="h-3 w-3" /> Active
          </span>
          {chipFilters.map((f) => {
            const cfg = configByKey[f.field];
            return (
              <FilterChip
                key={f.field}
                cfg={cfg}
                registryLabel={registry.fields[f.field]?.label ?? f.field}
                value={f.value}
                onChange={(v) => updateValue(f.field, v)}
                onRemove={() => removeFilter(f.field)}
              />
            );
          })}
          {extraChips}
        </div>
      )}
    </div>
  );
}
