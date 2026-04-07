import { useState, useEffect, useRef } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { MUMBAI_AREAS } from "@/data/serviceSkills";
import { supabase } from "@/integrations/supabase/client";

interface LocationSelectProps {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}

function normalizeLocation(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

export default function LocationSelect({ value, onChange, placeholder = "Select area" }: LocationSelectProps) {
  const [showCustom, setShowCustom] = useState(false);
  const [customValue, setCustomValue] = useState("");
  const [approvedLocations, setApprovedLocations] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    supabase
      .from("field_suggestions")
      .select("value")
      .eq("field_name", "location")
      .eq("status", "approved")
      .then(({ data }) => {
        if (data) {
          setApprovedLocations(data.map((d) => d.value));
        }
      });
  }, []);

  const allLocations = [...MUMBAI_AREAS];
  approvedLocations.forEach((loc) => {
    if (!allLocations.some((a) => a.toLowerCase() === loc.toLowerCase())) {
      allLocations.push(loc);
    }
  });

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
    const normalized = normalizeLocation(customValue);
    onChange(normalized);
    setShowCustom(false);

    // Check if already in standard list or approved
    const exists =
      MUMBAI_AREAS.some((a) => a.toLowerCase() === normalized.toLowerCase()) ||
      approvedLocations.some((a) => a.toLowerCase() === normalized.toLowerCase());

    if (!exists) {
      // Check if already suggested
      const { data: existing } = await supabase
        .from("field_suggestions")
        .select("id")
        .eq("field_name", "location")
        .ilike("value", normalized)
        .limit(1);

      if (!existing || existing.length === 0) {
        await supabase.from("field_suggestions").insert({
          field_name: "location",
          value: normalized,
          created_by: "Caller",
          status: "pending",
        } as any);
      }
    }
  };

  const isApproved = (loc: string) =>
    approvedLocations.some((a) => a.toLowerCase() === loc.toLowerCase()) &&
    !MUMBAI_AREAS.some((a) => a.toLowerCase() === loc.toLowerCase());

  if (showCustom) {
    return (
      <div className="flex gap-2">
        <Input
          ref={inputRef}
          placeholder="Type location name..."
          value={customValue}
          onChange={(e) => setCustomValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleCustomSubmit();
            if (e.key === "Escape") setShowCustom(false);
          }}
          className="flex-1"
        />
        <button
          type="button"
          onClick={handleCustomSubmit}
          className="rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground"
        >
          Add
        </button>
        <button
          type="button"
          onClick={() => setShowCustom(false)}
          className="text-xs text-muted-foreground hover:text-foreground"
        >
          Cancel
        </button>
      </div>
    );
  }

  return (
    <Select value={value || ""} onValueChange={handleSelectChange}>
      <SelectTrigger>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {allLocations.map((a) => (
          <SelectItem key={a} value={a}>
            <span className="flex items-center gap-2">
              {a}
              {isApproved(a) && (
                <Badge variant="outline" className="ml-1 text-[8px] px-1 py-0 border-green-400 text-green-600 bg-green-50">
                  Suggested
                </Badge>
              )}
            </span>
          </SelectItem>
        ))}
        <SelectItem value="__other__">
          <span className="font-medium text-primary">+ Other (type custom)</span>
        </SelectItem>
      </SelectContent>
    </Select>
  );
}
