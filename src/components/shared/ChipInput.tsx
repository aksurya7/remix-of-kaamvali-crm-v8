import { useState, KeyboardEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { X } from "lucide-react";

interface ChipInputProps {
  value: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  badgeClassName?: string;
}

/**
 * Reusable chip-style input.
 * - Type a value, press Enter or comma to add as a chip
 * - Click × on a chip to remove it
 * - Stores values as a string array
 */
export default function ChipInput({
  value,
  onChange,
  placeholder = "Type and press Enter…",
  className = "",
  inputClassName = "h-8 text-xs",
  badgeClassName = "text-[11px] gap-1 pr-1",
}: ChipInputProps) {
  const [draft, setDraft] = useState("");
  const list = Array.isArray(value) ? value : [];

  const commit = (raw: string) => {
    const v = raw.trim().replace(/,$/, "").trim();
    if (!v) return;
    if (list.some((x) => x.toLowerCase() === v.toLowerCase())) {
      setDraft("");
      return;
    }
    onChange([...list, v]);
    setDraft("");
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      commit(draft);
    } else if (e.key === "Backspace" && !draft && list.length) {
      onChange(list.slice(0, -1));
    }
  };

  const remove = (v: string) => onChange(list.filter((x) => x !== v));

  return (
    <div className={`flex flex-wrap items-center gap-1.5 rounded-md border border-input bg-background p-1.5 ${className}`}>
      {list.map((v) => (
        <Badge key={v} variant="secondary" className={badgeClassName}>
          {v}
          <button type="button" onClick={() => remove(v)} className="rounded hover:bg-muted-foreground/20" aria-label={`Remove ${v}`}>
            <X className="h-3 w-3" />
          </button>
        </Badge>
      ))}
      <Input
        className={`flex-1 min-w-[120px] border-0 shadow-none focus-visible:ring-0 px-1 ${inputClassName}`}
        placeholder={placeholder}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={onKey}
        onBlur={() => draft.trim() && commit(draft)}
      />
    </div>
  );
}
