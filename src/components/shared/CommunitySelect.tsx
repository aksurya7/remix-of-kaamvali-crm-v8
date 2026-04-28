import { useEffect, useRef } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { useState } from "react";
import { useCommunities } from "@/hooks/useGlobalData";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface Props {
  religion: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}

export default function CommunitySelect({ religion, value, onChange, placeholder = "Select community", className }: Props) {
  const [showCustom, setShowCustom] = useState(false);
  const [customValue, setCustomValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const prevReligion = useRef(religion);
  const { toast } = useToast();

  const { names: options, loading } = useCommunities(religion || undefined);

  const submitCustom = async () => {
    const v = customValue.trim();
    if (!v) return;

    // 1. Find religion id
    const { data: relRow } = await supabase
      .from("religions")
      .select("id")
      .ilike("name", religion)
      .maybeSingle();

    if (relRow?.id) {
      // 2. Check if community already exists for this religion (case-insensitive)
      const { data: existingCommunity } = await supabase
        .from("communities")
        .select("id, name")
        .eq("religion_id", relRow.id)
        .ilike("name", v)
        .maybeSingle();

      if (!existingCommunity) {
        // 3a. Add immediately to global module so caller can use it now
        await supabase.from("communities").insert({
          religion_id: relRow.id,
          name: v,
          is_active: true,
        } as any);

        // 4. Send to admin for spell-check / correction (will auto-rename via corrected_value on approve)
        const { data: existingSugg } = await supabase
          .from("field_suggestions")
          .select("id")
          .eq("field_name", `community:${religion}`)
          .ilike("value", v)
          .limit(1);
        if (!existingSugg || existingSugg.length === 0) {
          await supabase.from("field_suggestions").insert({
            field_name: `community:${religion}`,
            value: v,
            created_by: "Caller",
            status: "pending",
          } as any);
        }
        toast({ title: "Added", description: `"${v}" added — sent to admin for spell check` });
      } else {
        toast({ title: "Already exists", description: `Using existing "${existingCommunity.name}"` });
      }
    }

    onChange(v);
    setShowCustom(false);
  };


  // Reset community when religion changes and current value not in new list
  useEffect(() => {
    if (prevReligion.current !== religion && value) {
      if (options.length > 0 && !options.includes(value)) {
        onChange("");
      }
    }
    prevReligion.current = religion;
  }, [religion, value, onChange, options]);

  if (!religion) {
    return (
      <Select disabled>
        <SelectTrigger className={className}>
          <SelectValue placeholder="Select religion first" />
        </SelectTrigger>
        <SelectContent />
      </Select>
    );
  }

  if (loading) {
    return (
      <Select disabled>
        <SelectTrigger className={className}>
          <SelectValue placeholder="Loading..." />
        </SelectTrigger>
        <SelectContent />
      </Select>
    );
  }

  if (showCustom) {
    return (
      <div className={`flex gap-2 ${className || ""}`}>
        <Input
          ref={inputRef}
          placeholder="Type community..."
          value={customValue}
          onChange={(e) => setCustomValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && customValue.trim()) { e.preventDefault(); submitCustom(); }
            if (e.key === "Escape") setShowCustom(false);
          }}
          className="flex-1"
        />
        <button type="button" onClick={submitCustom} className="rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground">Add</button>
        <button type="button" onClick={() => setShowCustom(false)} className="text-xs text-muted-foreground hover:text-foreground">Cancel</button>
      </div>
    );
  }

  return (
    <Select value={value || ""} onValueChange={(v) => {
      if (v === "__other__") {
        setShowCustom(true);
        setCustomValue("");
        setTimeout(() => inputRef.current?.focus(), 100);
      } else {
        onChange(v);
      }
    }}>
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
