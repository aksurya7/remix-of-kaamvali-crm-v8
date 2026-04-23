import { useState, useEffect } from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSalaryPresets } from "@/hooks/useSalaryPresets";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface Props {
  workType: string;
  min: number | null | undefined;
  max: number | null | undefined;
  onChange: (min: number | null, max: number | null) => void;
  required?: boolean;
}

function PresetCombobox({
  workType,
  value,
  onChange,
  placeholder,
}: {
  workType: string;
  value: number | null | undefined;
  onChange: (v: number | null) => void;
  placeholder: string;
}) {
  const { presets, refresh } = useSalaryPresets(workType);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const { toast } = useToast();

  const numericSearch = parseInt(search.replace(/[^0-9]/g, ""), 10);
  const showAddCustom =
    !isNaN(numericSearch) &&
    numericSearch > 0 &&
    !presets.some((p) => p.amount === numericSearch);

  const handleSuggest = async () => {
    if (isNaN(numericSearch)) return;
    await supabase.from("field_suggestions").insert({
      field_name: `salary_preset_${workType}`,
      value: String(numericSearch),
      status: "pending",
    } as any);
    onChange(numericSearch);
    toast({
      title: "Custom value used",
      description: `₹${numericSearch} sent to admin for approval as a preset.`,
    });
    setOpen(false);
    setSearch("");
    refresh();
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          className="w-full justify-between font-normal"
        >
          {value ? `₹${value.toLocaleString()}` : <span className="text-muted-foreground">{placeholder}</span>}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0 pointer-events-auto" align="start">
        <Command>
          <CommandInput
            placeholder="Search or type custom amount..."
            value={search}
            onValueChange={setSearch}
          />
          <CommandList>
            <CommandEmpty>
              {showAddCustom ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start"
                  onClick={handleSuggest}
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Use ₹{numericSearch.toLocaleString()} (suggest to admin)
                </Button>
              ) : (
                "No presets found."
              )}
            </CommandEmpty>
            <CommandGroup>
              {presets.map((p) => (
                <CommandItem
                  key={p.id}
                  value={String(p.amount)}
                  onSelect={() => {
                    onChange(p.amount);
                    setOpen(false);
                    setSearch("");
                  }}
                >
                  <Check
                    className={cn("mr-2 h-4 w-4", value === p.amount ? "opacity-100" : "opacity-0")}
                  />
                  ₹{p.amount.toLocaleString()}
                </CommandItem>
              ))}
              {showAddCustom && (
                <CommandItem onSelect={handleSuggest}>
                  <Plus className="mr-2 h-4 w-4" />
                  Use ₹{numericSearch.toLocaleString()} (suggest to admin)
                </CommandItem>
              )}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

export default function SalaryRangeSelector({ workType, min, max, onChange, required }: Props) {
  const [error, setError] = useState<string>("");

  useEffect(() => {
    if (min != null && max != null && min > max) {
      setError("Min salary cannot be greater than max salary");
    } else {
      setError("");
    }
  }, [min, max]);

  return (
    <div className="space-y-1.5">
      <Label className="text-xs">
        Salary Expectation Range {required && "*"}
      </Label>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <PresetCombobox
            workType={workType}
            value={min}
            onChange={(v) => onChange(v, max ?? null)}
            placeholder="Min ₹"
          />
        </div>
        <div>
          <PresetCombobox
            workType={workType}
            value={max}
            onChange={(v) => onChange(min ?? null, v)}
            placeholder="Max ₹"
          />
        </div>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
      {!error && min != null && max != null && (
        <p className="text-xs text-muted-foreground">
          ₹{min.toLocaleString()} – ₹{max.toLocaleString()}
        </p>
      )}
    </div>
  );
}
