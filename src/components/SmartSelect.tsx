import { useState, useRef, useEffect } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useFieldOptions } from "@/hooks/useFieldOptions";
import { normalizeValue } from "@/data/fieldDefaults";
import { supabase } from "@/integrations/supabase/client";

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
  const inputRef = useRef<HTMLInputElement>(null);

  const options = getOptions(fieldName);

  const handleSelectChange = (v: string) => {
    if (v === "__other__") {
      setShowCustom(true);
      setCustomValue("");
      setTimeout(() => inputRef.current?.focus(), 100);
    } else {
      setShowCustom(false);
      onChange(v);
    }
  };

  const handleCustomSubmit = async () => {
    if (!customValue.trim()) return;
    const normalized = normalizeValue(customValue);
    onChange(normalized);
    setShowCustom(false);

    // Check if already in options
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
      }
    }
  };

  if (showCustom) {
    return (
      <div className={`flex gap-2 ${className || ""}`}>
        <Input
          ref={inputRef}
          placeholder="Type custom value..."
          value={customValue}
          onChange={(e) => setCustomValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") { e.preventDefault(); handleCustomSubmit(); }
            if (e.key === "Escape") setShowCustom(false);
          }}
          className="flex-1"
        />
        <button type="button" onClick={handleCustomSubmit} className="rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground">
          Add
        </button>
        <button type="button" onClick={() => setShowCustom(false)} className="text-xs text-muted-foreground hover:text-foreground">
          Cancel
        </button>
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
