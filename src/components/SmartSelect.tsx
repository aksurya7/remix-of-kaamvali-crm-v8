import { useState, useRef } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { useFieldOptions } from "@/hooks/useFieldOptions";
import { normalizeValue, findFuzzyMatch } from "@/data/fieldDefaults";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface SmartSelectProps {
  fieldName: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}

export default function SmartSelect({ fieldName, value, onChange, placeholder = "Select...", className }: SmartSelectProps) {
  const { getOptions } = useFieldOptions();
  const [showCustom, setShowCustom] = useState(false);
  const [customValue, setCustomValue] = useState("");
  const [fuzzyHint, setFuzzyHint] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const options = getOptions(fieldName);

  const handleSelectChange = (v: string) => {
    if (v === "__other__") {
      setShowCustom(true);
      setCustomValue("");
      setFuzzyHint(null);
      setTimeout(() => inputRef.current?.focus(), 100);
    } else {
      setShowCustom(false);
      onChange(v);
    }
  };

  const handleCustomSubmit = async () => {
    if (!customValue.trim()) return;
    const normalized = normalizeValue(customValue);

    // Fuzzy duplicate check
    const match = findFuzzyMatch(normalized, options);
    if (match) {
      setFuzzyHint(match);
      return;
    }

    onChange(normalized);
    setShowCustom(false);
    setFuzzyHint(null);

    // Check if already in options (exact)
    const exists = options.some((o) => o.toLowerCase() === normalized.toLowerCase());
    if (!exists) {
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
    if (fuzzyHint) {
      onChange(fuzzyHint);
      setShowCustom(false);
      setFuzzyHint(null);
    }
  };

  if (showCustom) {
    return (
      <div className={`space-y-2 ${className || ""}`}>
        <div className="flex gap-2">
          <Input
            ref={inputRef}
            placeholder="Type custom value..."
            value={customValue}
            onChange={(e) => {
              setCustomValue(e.target.value);
              setFuzzyHint(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") { e.preventDefault(); handleCustomSubmit(); }
              if (e.key === "Escape") { setShowCustom(false); setFuzzyHint(null); }
            }}
            className="flex-1"
          />
          <button type="button" onClick={handleCustomSubmit} className="rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground">
            Add
          </button>
          <button type="button" onClick={() => { setShowCustom(false); setFuzzyHint(null); }} className="text-xs text-muted-foreground hover:text-foreground">
            Cancel
          </button>
        </div>
        {fuzzyHint && (
          <div className="rounded-md border border-amber-300 bg-amber-50 p-2 text-xs dark:bg-amber-950/30 dark:border-amber-700">
            <p className="text-amber-800 dark:text-amber-300">
              ⚠️ Similar option already exists: <strong>{fuzzyHint}</strong>
            </p>
            <button type="button" onClick={useFuzzyMatch} className="mt-1 text-primary font-medium hover:underline">
              Use "{fuzzyHint}" instead →
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <Select value={value || ""} onValueChange={handleSelectChange}>
      <SelectTrigger className={className}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((opt) => (
          <SelectItem key={opt} value={opt}>{opt}</SelectItem>
        ))}
        <SelectItem value="__other__">
          <span className="font-medium text-primary">+ Other (type custom)</span>
        </SelectItem>
      </SelectContent>
    </Select>
  );
}
