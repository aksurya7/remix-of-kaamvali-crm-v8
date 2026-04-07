import { useState, useRef, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useFieldOptions } from "@/hooks/useFieldOptions";
import { normalizeValue, findFuzzyMatch } from "@/data/fieldDefaults";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface SmartComboboxProps {
  fieldName: string;
  selected: string[];
  onToggle: (item: string) => void;
  placeholder?: string;
  allowCustom?: boolean;
  className?: string;
}

export default function SmartCombobox({
  fieldName,
  selected,
  onToggle,
  placeholder = "Type to search or add...",
  allowCustom = true,
  className,
}: SmartComboboxProps) {
  const { getOptions } = useFieldOptions();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [fuzzyHint, setFuzzyHint] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  const options = getOptions(fieldName);

  const filtered = query.trim()
    ? options.filter(
        (o) => o.toLowerCase().includes(query.toLowerCase()) && !selected.includes(o)
      )
    : options.filter((o) => !selected.includes(o));

  const showAdd =
    allowCustom &&
    query.trim() &&
    !options.some((o) => o.toLowerCase() === query.trim().toLowerCase()) &&
    !selected.includes(query.trim());

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
        setFuzzyHint(null);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Click existing option — no fuzzy check needed
  const selectExisting = (item: string) => {
    onToggle(item);
    setQuery("");
    setFuzzyHint(null);
  };

  // Add custom value — runs fuzzy check
  const addCustomItem = async (item: string) => {
    const normalized = normalizeValue(item);

    const allExisting = [...options, ...selected];
    const match = findFuzzyMatch(normalized, allExisting);
    if (match && !selected.includes(match)) {
      setFuzzyHint(match);
      return;
    }
    if (match && selected.includes(match)) {
      toast({ title: "Already selected", description: `"${match}" is already in your list` });
      setQuery("");
      setFuzzyHint(null);
      return;
    }

    onToggle(normalized);
    setQuery("");
    setFuzzyHint(null);

    const exists = options.some((o) => o.toLowerCase() === normalized.toLowerCase());
    if (!exists && allowCustom) {
      const { data: existing } = await supabase
        .from("field_suggestions")
        .select("id")
        .eq("field_name", fieldName)
        .ilike("value", normalized)
        .limit(1);

      if (!existing || existing.length === 0) {
        await supabase.from("field_suggestions").insert({
          field_name: fieldName,
          value: normalized,
          created_by: "Caller",
          status: "pending",
        } as any);
        toast({ title: "Suggestion sent", description: `"${normalized}" sent for admin approval` });
      }
    }
  };

  const useFuzzyMatch = () => {
    if (fuzzyHint && !selected.includes(fuzzyHint)) {
      onToggle(fuzzyHint);
    }
    setQuery("");
    setFuzzyHint(null);
  };

  return (
    <div ref={ref} className={cn("relative", className)}>
      {selected.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {selected.map((item) => (
            <Badge key={item} variant="default" className="gap-1 text-xs">
              {item}
              <X className="h-3 w-3 cursor-pointer" onClick={() => onToggle(item)} />
            </Badge>
          ))}
        </div>
      )}
      <Input
        placeholder={placeholder}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
          setFuzzyHint(null);
        }}
        onFocus={() => setOpen(true)}
      />
      {fuzzyHint && (
        <div className="mt-1 rounded-md border border-amber-300 bg-amber-50 p-2 text-xs dark:bg-amber-950/30 dark:border-amber-700">
          <p className="text-amber-800 dark:text-amber-300">
            ⚠️ Similar option already exists: <strong>{fuzzyHint}</strong>
          </p>
          <button type="button" onClick={useFuzzyMatch} className="mt-1 text-primary font-medium hover:underline">
            Use "{fuzzyHint}" instead →
          </button>
        </div>
      )}
      {open && !fuzzyHint && (filtered.length > 0 || showAdd) && (
        <div className="absolute z-50 mt-1 max-h-48 w-full overflow-y-auto rounded-md border border-border bg-popover shadow-lg">
          {filtered.map((item) => (
            <button
              key={item}
              type="button"
              className="w-full px-3 py-2 text-left text-sm hover:bg-accent"
              onClick={() => selectExisting(item)}
            >
              {item}
            </button>
          ))}
          {showAdd && (
            <button
              type="button"
              className="w-full px-3 py-2 text-left text-sm font-medium text-primary hover:bg-accent"
              onClick={() => addCustomItem(query.trim())}
            >
              + Add "{query.trim()}"
            </button>
          )}
        </div>
      )}
    </div>
  );
}
