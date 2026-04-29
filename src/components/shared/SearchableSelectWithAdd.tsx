import { useState, useMemo, useEffect } from "react";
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
  addNew?: {
    fieldName: string;
    table?: "religions" | "communities" | "lead_sources" | "lost_reasons" | "hold_reasons" | "cuisines" | "dishes" | "states" | "cities" | "areas" | "pipeline_stages";
    extraInsert?: Record<string, any>;
    onAdded?: (newValue: string) => void | Promise<void>;
    createdBy?: string;
  };
}

export default function SearchableSelectWithAdd({
  value, onChange, options, placeholder = "Select...", searchPlaceholder = "Search or type to add...",
  emptyText = "No results.", disabled, loading, clearable = true, triggerClassName, addNew,
}: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  // Locally-added values for instant UI (merged with parent options)
  const [localAdded, setLocalAdded] = useState<string[]>([]);
  // Names known to be pending admin approval — for badge display
  const [pendingNames, setPendingNames] = useState<Set<string>>(new Set());
  const { toast } = useToast();

  // Fetch pending suggestions for this field once (and after we add new ones)
  const fieldName = addNew?.fieldName;
  const refetchPending = async () => {
    if (!fieldName) return;
    const { data } = await supabase
      .from("field_suggestions")
      .select("value")
      .eq("field_name", fieldName)
      .eq("status", "pending");
    setPendingNames(new Set((data || []).map((d: any) => (d.value || "").toLowerCase())));
  };
  useEffect(() => { refetchPending(); /* eslint-disable-next-line */ }, [fieldName]);

  // Merge parent options with optimistic local additions + stored value (dedupe case-insensitive)
  // CRITICAL: Always include the current `value` even if not in options — never reset/lose it
  const mergedOptions = useMemo(() => {
    const seen = new Set(options.map((o) => o.toLowerCase()));
    const extras = localAdded.filter((v) => !seen.has(v.toLowerCase()));
    const merged = [...options, ...extras];
    if (value && value.trim() && !merged.some((o) => o.toLowerCase() === value.toLowerCase())) {
      merged.push(value);
    }
    return merged;
  }, [options, localAdded, value]);

  // Once parent refetch catches up, prune localAdded entries already present
  useEffect(() => {
    if (!localAdded.length) return;
    const optsLower = new Set(options.map((o) => o.toLowerCase()));
    const remaining = localAdded.filter((v) => !optsLower.has(v.toLowerCase()));
    if (remaining.length !== localAdded.length) setLocalAdded(remaining);
  }, [options, localAdded]);

  const normalized = useMemo(() => mergedOptions.map((o) => ({ value: o, label: o })), [mergedOptions]);
  const selected = normalized.find((o) => o.value === value)
    || (value ? normalized.find((o) => o.value.toLowerCase() === value.toLowerCase()) : undefined);

  const trimmed = search.trim();
  const exactMatch = trimmed && normalized.some((o) => o.label.toLowerCase() === trimmed.toLowerCase());
  const showAdd = !!addNew && !!trimmed && !exactMatch && !loading;

  const handleAdd = async () => {
    if (!addNew || !trimmed) return;
    setAdding(true);
    // Strict normalize: trim + collapse whitespace + Title Case via normalizeValue
    const final = normalizeValue(trimmed.replace(/\s+/g, " "));
    const finalLower = final.toLowerCase();

    // 1. Strong dedupe against current (merged) options — case + whitespace insensitive
    const existing = normalized.find((o) => o.label.toLowerCase() === finalLower);
    if (existing) {
      onChange(existing.value);
      setOpen(false); setSearch(""); setAdding(false);
      toast({ title: "Already exists", description: `Selected "${existing.label}"` });
      return;
    }

    // 2. Insert into global module (DB-level case-insensitive dedupe)
    if (addNew.table) {
      const { data: existRow, error: chkErr } = await supabase
        .from(addNew.table)
        .select("name")
        .ilike("name", final)
        .maybeSingle();
      if (chkErr && chkErr.code !== "PGRST116") {
        toast({ title: "Check failed", description: chkErr.message, variant: "destructive" });
        setAdding(false); return;
      }
      if (existRow) {
        // Already in DB but parent options not yet refreshed → optimistic add + select
        setLocalAdded((p) => (p.some((x) => x.toLowerCase() === finalLower) ? p : [...p, (existRow as any).name || final]));
        onChange((existRow as any).name || final);
        await addNew.onAdded?.(final);
        setOpen(false); setSearch(""); setAdding(false);
        toast({ title: "Already exists", description: `Selected "${(existRow as any).name || final}"` });
        return;
      }
      const payload: any = { name: final, is_active: true, ...(addNew.extraInsert || {}) };
      const { error } = await supabase.from(addNew.table).insert(payload);
      if (error) {
        toast({ title: "Add failed", description: error.message, variant: "destructive" });
        setAdding(false); return;
      }
    }

    // 3. Log suggestion (admin spell-check)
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

    // 4. INSTANT UI — local insert + select, then background refetch
    setLocalAdded((p) => [...p, final]);
    setPendingNames((p) => new Set(p).add(finalLower));
    onChange(final);
    toast({ title: "Added", description: `"${final}" added — sent to admin for spell-check` });
    setOpen(false); setSearch(""); setAdding(false);

    // Background refetch (don't block UI)
    Promise.resolve().then(() => addNew.onAdded?.(final));
  };

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) setSearch(""); if (o) refetchPending(); }}>
      <PopoverTrigger asChild>
        <Button
          type="button" variant="outline" role="combobox" aria-expanded={open} disabled={disabled || loading}
          className={cn("h-9 w-full justify-between text-xs font-normal",
            !selected && "text-muted-foreground", triggerClassName)}
        >
          <span className="truncate">
            {loading ? "Loading..." : selected ? (
              <>
                {selected.label}
                {pendingNames.has(selected.label.toLowerCase()) && (
                  <span className="ml-1.5 text-[9px] text-amber-600">(pending)</span>
                )}
              </>
            ) : placeholder}
          </span>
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
              {normalized.map((opt) => {
                const isPending = pendingNames.has(opt.label.toLowerCase());
                return (
                  <CommandItem
                    key={opt.value}
                    value={opt.label}
                    onSelect={() => { onChange(opt.value === value ? "" : opt.value); setOpen(false); setSearch(""); }}
                    className="text-xs cursor-pointer"
                  >
                    <Check className={cn("mr-2 h-3.5 w-3.5", value === opt.value ? "opacity-100" : "opacity-0")} />
                    <span className="flex-1">{opt.label}</span>
                    {isPending && (
                      <span className="ml-2 text-[9px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 border border-amber-300">
                        pending
                      </span>
                    )}
                  </CommandItem>
                );
              })}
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
