import { useState, useMemo } from "react";
import { Check, ChevronsUpDown, X, Loader2, Plus } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { normalizeValue } from "@/data/fieldDefaults";

interface Props {
  value: string | null | undefined;
  onChange: (value: string) => void;
  options: string[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
  loading?: boolean;
  clearable?: boolean;
  triggerClassName?: string;
  /** Set of optional add-new behavior. Omit to disable Add. */
  addNew?: {
    /** Suggestion field_name (e.g. "community:Hindu", "religion", "lead_source"). */
    fieldName: string;
    /** Global module table to insert into. If omitted only field_suggestions is written. */
    table?: "religions" | "communities" | "lead_sources" | "lost_reasons" | "hold_reasons" | "cuisines" | "states" | "cities" | "areas";
    /** Extra columns to include on insert (e.g. religion_id, city_id, category). */
    extraInsert?: Record<string, any>;
    /** Called after successful add so caller can refetch options. */
    onAdded?: (newValue: string) => void | Promise<void>;
    /** Created-by label for the suggestion. */
    createdBy?: string;
  };
}

/**
 * Universal searchable select with inline "Add new" support.
 * - Type-to-search, keyboard nav, clear button.
 * - When the typed text doesn't exist, shows an "Add ..." action that:
 *   1. Case-insensitive duplicate-check (selects existing if found).
 *   2. Inserts into the global module table immediately.
 *   3. Logs to field_suggestions (status=pending) for admin spell-check.
 *   4. Auto-selects the new value and refreshes options.
 */
export default function SearchableSelectWithAdd({
  value, onChange, options, placeholder = "Select...", searchPlaceholder = "Search or type to add...",
  emptyText = "No results.", disabled, loading, clearable = true, triggerClassName, addNew,
}: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const { toast } = useToast();

  const normalized = useMemo(() => options.map((o) => ({ value: o, label: o })), [options]);
  const selected = normalized.find((o) => o.value === value);

  // Detect when typed text isn't an existing option (case-insensitive)
  const trimmed = search.trim();
  const exactMatch = trimmed && normalized.some((o) => o.label.toLowerCase() === trimmed.toLowerCase());
  const showAdd = !!addNew && !!trimmed && !exactMatch && !loading;

  const handleAdd = async () => {
    if (!addNew || !trimmed) return;
    setAdding(true);
    const final = normalizeValue(trimmed);

    // 1. Case-insensitive dedupe against current options
    const existing = normalized.find((o) => o.label.toLowerCase() === final.toLowerCase());
    if (existing) {
      onChange(existing.value);
      setOpen(false); setSearch(""); setAdding(false);
      toast({ title: "Already exists", description: `Selected "${existing.label}"` });
      return;
    }

    // 2. Insert into global module (if specified)
    if (addNew.table) {
      // Check DB for case-insensitive existing row
      const { data: existRow } = await supabase
        .from(addNew.table)
        .select("name")
        .ilike("name", final)
        .maybeSingle();

      if (!existRow) {
        const payload: any = { name: final, is_active: true, ...(addNew.extraInsert || {}) };
        const { error } = await supabase.from(addNew.table).insert(payload);
        if (error) {
          toast({ title: "Add failed", description: error.message, variant: "destructive" });
          setAdding(false);
          return;
        }
      }
    }

    // 3. Log suggestion (admin spell-check) — dedupe by field_name + value
    const { data: sugg } = await supabase
      .from("field_suggestions")
      .select("id")
      .eq("field_name", addNew.fieldName)
      .ilike("value", final)
      .limit(1);
    if (!sugg || sugg.length === 0) {
      await supabase.from("field_suggestions").insert({
        field_name: addNew.fieldName,
        value: final,
        status: "pending",
        created_by: addNew.createdBy || "Caller",
      } as any);
    }

    // 4. Notify parent to refetch & select
    await addNew.onAdded?.(final);
    onChange(final);
    toast({ title: "Added", description: `"${final}" added — sent to admin for spell-check` });
    setOpen(false); setSearch(""); setAdding(false);
  };

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) setSearch(""); }}>
      <PopoverTrigger asChild>
        <Button
          type="button" variant="outline" role="combobox" aria-expanded={open} disabled={disabled || loading}
          className={cn("h-9 w-full justify-between text-xs font-normal",
            !selected && "text-muted-foreground", triggerClassName)}
        >
          <span className="truncate">{loading ? "Loading..." : selected ? selected.label : placeholder}</span>
          <span className="flex items-center gap-1 shrink-0">
            {clearable && selected && !disabled && !loading && (
              <X className="h-3.5 w-3.5 opacity-60 hover:opacity-100"
                onClick={(e) => { e.stopPropagation(); e.preventDefault(); onChange(""); }} />
            )}
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin opacity-50" /> : <ChevronsUpDown className="h-3.5 w-3.5 opacity-50" />}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
        <Command
          filter={(itemValue, q) => {
            if (!q) return 1;
            return itemValue.toLowerCase().includes(q.toLowerCase()) ? 1 : 0;
          }}
        >
          <CommandInput
            placeholder={searchPlaceholder}
            className="h-9 text-xs"
            value={search}
            onValueChange={setSearch}
          />
          <CommandList>
            {!showAdd && (
              <CommandEmpty className="py-4 text-center text-xs text-muted-foreground">{emptyText}</CommandEmpty>
            )}
            <CommandGroup>
              {normalized.map((opt) => (
                <CommandItem
                  key={opt.value}
                  value={opt.label}
                  onSelect={() => { onChange(opt.value === value ? "" : opt.value); setOpen(false); setSearch(""); }}
                  className="text-xs cursor-pointer"
                >
                  <Check className={cn("mr-2 h-3.5 w-3.5", value === opt.value ? "opacity-100" : "opacity-0")} />
                  {opt.label}
                </CommandItem>
              ))}
            </CommandGroup>
            {showAdd && (
              <CommandGroup>
                <CommandItem
                  value={`__add__${trimmed}`}
                  onSelect={handleAdd}
                  className="text-xs cursor-pointer text-primary font-medium"
                  disabled={adding}
                >
                  {adding ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <Plus className="mr-2 h-3.5 w-3.5" />}
                  Add "{trimmed}"
                </CommandItem>
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
