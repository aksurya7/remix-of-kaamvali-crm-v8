import { useState, useRef, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface ComboboxInputProps {
  options: string[];
  selected: string[];
  onToggle: (item: string) => void;
  placeholder?: string;
  allowCustom?: boolean;
  className?: string;
}

export default function ComboboxInput({
  options,
  selected,
  onToggle,
  placeholder = "Type to search or add...",
  allowCustom = true,
  className,
}: ComboboxInputProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const filtered = options.filter(
    (o) => o.toLowerCase().includes(query.toLowerCase()) && !selected.includes(o)
  );
  const showAdd = allowCustom && query.trim() && !options.some((o) => o.toLowerCase() === query.trim().toLowerCase()) && !selected.includes(query.trim());

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const addItem = (item: string) => {
    onToggle(item);
    setQuery("");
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
        onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
      />
      {open && (filtered.length > 0 || showAdd) && (
        <div className="absolute z-50 mt-1 max-h-48 w-full overflow-y-auto rounded-md border border-border bg-popover shadow-lg">
          {filtered.map((item) => (
            <button
              key={item}
              type="button"
              className="w-full px-3 py-2 text-left text-sm hover:bg-accent"
              onClick={() => addItem(item)}
            >
              {item}
            </button>
          ))}
          {showAdd && (
            <button
              type="button"
              className="w-full px-3 py-2 text-left text-sm font-medium text-primary hover:bg-accent"
              onClick={() => addItem(query.trim())}
            >
              + Add "{query.trim()}"
            </button>
          )}
        </div>
      )}
    </div>
  );
}
