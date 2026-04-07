import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import SmartSelect from "@/components/SmartSelect";
import { Plus, X, SlidersHorizontal } from "lucide-react";

export interface FilterCondition {
  id: string;
  type: string;
  label: string;
  value: any;
}

export interface FilterDefinition {
  type: string;
  label: string;
  icon?: string;
  render: "select" | "multi-badge" | "range" | "smart-select";
  options?: { value: string; label: string }[];
  fieldName?: string; // for smart-select
}

interface Props {
  definitions: FilterDefinition[];
  conditions: FilterCondition[];
  onChange: (conditions: FilterCondition[]) => void;
}

export default function FilterConditionBuilder({ definitions, conditions, onChange }: Props) {
  const [popoverOpen, setPopoverOpen] = useState(false);

  const activeTypes = new Set(conditions.map((c) => c.type));
  const availableFilters = definitions.filter((d) => !activeTypes.has(d.type));

  const addCondition = (def: FilterDefinition) => {
    onChange([...conditions, { id: crypto.randomUUID(), type: def.type, label: def.label, value: def.render === "multi-badge" ? [] : def.render === "range" ? { min: "", max: "" } : "" }]);
    setPopoverOpen(false);
  };

  const updateCondition = (id: string, value: any) => {
    onChange(conditions.map((c) => (c.id === id ? { ...c, value } : c)));
  };

  const removeCondition = (id: string) => {
    onChange(conditions.filter((c) => c.id !== id));
  };

  const clearAll = () => onChange([]);

  const renderConditionControl = (condition: FilterCondition) => {
    const def = definitions.find((d) => d.type === condition.type);
    if (!def) return null;

    switch (def.render) {
      case "select":
        return (
          <Select value={condition.value || ""} onValueChange={(v) => updateCondition(condition.id, v)}>
            <SelectTrigger className="h-7 text-xs w-32">
              <SelectValue placeholder="Any" />
            </SelectTrigger>
            <SelectContent>
              {def.options?.map((o) => (
                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        );

      case "multi-badge":
        return (
          <div className="flex flex-wrap gap-1">
            {def.options?.map((o) => {
              const selected = (condition.value as string[] || []).includes(o.value);
              return (
                <Badge
                  key={o.value}
                  variant={selected ? "default" : "outline"}
                  className="cursor-pointer text-[10px]"
                  onClick={() => {
                    const arr = condition.value as string[] || [];
                    updateCondition(condition.id, selected ? arr.filter((v: string) => v !== o.value) : [...arr, o.value]);
                  }}
                >
                  {o.label}
                </Badge>
              );
            })}
          </div>
        );

      case "range":
        return (
          <div className="flex items-center gap-1.5">
            <Input
              type="number"
              placeholder="Min"
              value={(condition.value as any)?.min || ""}
              onChange={(e) => updateCondition(condition.id, { ...condition.value, min: e.target.value })}
              className="h-7 w-20 text-xs"
            />
            <span className="text-xs text-muted-foreground">to</span>
            <Input
              type="number"
              placeholder="Max"
              value={(condition.value as any)?.max || ""}
              onChange={(e) => updateCondition(condition.id, { ...condition.value, max: e.target.value })}
              className="h-7 w-20 text-xs"
            />
          </div>
        );

      case "smart-select":
        return (
          <div className="w-40">
            <SmartSelect
              fieldName={def.fieldName || condition.type}
              value={condition.value || ""}
              onChange={(v) => updateCondition(condition.id, v)}
              placeholder="Select..."
            />
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="space-y-2">
      {/* Active conditions */}
      {conditions.length > 0 && (
        <div className="space-y-2">
          {conditions.map((condition) => (
            <div key={condition.id} className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5">
              <span className="text-xs font-medium text-muted-foreground whitespace-nowrap">{condition.label}:</span>
              <div className="flex-1">{renderConditionControl(condition)}</div>
              <button onClick={() => removeCondition(condition.id)} className="text-muted-foreground hover:text-destructive">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Add filter + Clear */}
      <div className="flex items-center gap-2">
        {availableFilters.length > 0 && (
          <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="h-7 text-xs gap-1.5">
                <Plus className="h-3 w-3" />
                Add Filter
                {conditions.length > 0 && (
                  <Badge variant="secondary" className="h-4 px-1 text-[9px]">{conditions.length}</Badge>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-48 p-1.5" align="start">
              <div className="space-y-0.5">
                {availableFilters.map((def) => (
                  <button
                    key={def.type}
                    onClick={() => addCondition(def)}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-accent text-left"
                  >
                    {def.icon && <span>{def.icon}</span>}
                    {def.label}
                  </button>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        )}
        {conditions.length > 0 && (
          <button onClick={clearAll} className="text-xs text-primary hover:underline">
            Clear all
          </button>
        )}
      </div>
    </div>
  );
}
