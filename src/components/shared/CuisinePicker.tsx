import { useState, useRef, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Plus } from "lucide-react";
import SearchableSelectWithAdd from "@/components/shared/SearchableSelectWithAdd";
import { useCuisines } from "@/hooks/useGlobalData";

interface CuisinePickerProps {
  value: string[];
  onChange: (next: string[]) => void;
  serviceKey?: string;
  createdBy?: string;
  size?: "sm" | "md";
  label?: string;
}

/**
 * Unified cuisine picker — used by maid registration, maid edit, and client requirements.
 *
 * UI rules:
 *  - Selected & available cuisines render as chips inline.
 *  - The LAST item in the row is a "+ Add Cuisine" chip.
 *  - Clicking it opens a searchable dropdown that allows selecting an existing
 *    cuisine OR typing a new one (which is saved to the global `cuisines` table
 *    and posted to `field_suggestions` for admin review).
 *  - There is NO separate input field below the chip row.
 */
export default function CuisinePicker({
  value,
  onChange,
  serviceKey = "cook",
  createdBy = "Caller",
  size = "md",
  label,
}: CuisinePickerProps) {
  const { cuisines, refetch } = useCuisines(serviceKey);
  const [adding, setAdding] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const selected = Array.isArray(value) ? value : [];

  const toggle = (name: string) => {
    if (selected.includes(name)) onChange(selected.filter((x) => x !== name));
    else onChange([...selected, name]);
  };

  // Close the inline picker on outside click
  useEffect(() => {
    if (!adding) return;
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setAdding(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [adding]);

  const chipCls = size === "sm"
    ? "cursor-pointer text-[10px] px-2 py-1"
    : "cursor-pointer text-[11px] px-2.5 py-1";

  const availableForAdd = cuisines
    .map((c) => c.name)
    .filter((n) => !selected.includes(n));

  return (
    <div className="space-y-1.5">
      {label && <div className="text-[11px] text-muted-foreground">{label}</div>}
      <div className="flex flex-wrap gap-1.5 items-center" ref={wrapRef}>
        {cuisines.map((c) => (
          <Badge
            key={c.id}
            variant={selected.includes(c.name) ? "default" : "outline"}
            className={chipCls}
            onClick={() => toggle(c.name)}
          >
            {c.name}
          </Badge>
        ))}
        {/* Selected items not present in DB list (e.g., legacy/custom) — keep them visible */}
        {selected
          .filter((n) => !cuisines.some((c) => c.name === n))
          .map((n) => (
            <Badge
              key={`extra-${n}`}
              variant="default"
              className={chipCls}
              onClick={() => toggle(n)}
            >
              {n}
            </Badge>
          ))}

        {!adding ? (
          <Badge
            variant="outline"
            className={`${chipCls} border-dashed gap-1 text-primary hover:bg-primary/10`}
            onClick={() => setAdding(true)}
          >
            <Plus className="h-3 w-3" /> Add Cuisine
          </Badge>
        ) : (
          <div className="min-w-[200px]">
            <SearchableSelectWithAdd
              value=""
              onChange={(v) => {
                if (v && !selected.includes(v)) onChange([...selected, v]);
                setAdding(false);
              }}
              options={availableForAdd}
              placeholder="Search or type new cuisine…"
              searchPlaceholder="Type a cuisine…"
              addNew={{
                fieldName: "cuisine",
                table: "cuisines",
                extraInsert: { service_key: serviceKey },
                onAdded: async () => { await refetch(); },
                createdBy,
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
