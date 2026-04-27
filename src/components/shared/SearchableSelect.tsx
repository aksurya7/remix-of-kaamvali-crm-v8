import { useState, useMemo } from "react";
import { Check, ChevronsUpDown, X, Loader2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface SearchableSelectOption {
  value: string;
  label: string;
}

interface Props {
  value: string | null | undefined;
  onChange: (value: string) => void;
  options: SearchableSelectOption[] | string[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
  loading?: boolean;
  clearable?: boolean;
  className?: string;
  triggerClassName?: string;
}

/**
 * Reusable searchable single-select.
 * Built on shadcn Command + Popover.
 * Features: type-to-search, keyboard nav, clear button, no-results state, loading state.
 */
export default function SearchableSelect({
  value,
  onChange,
  options,
  placeholder = "Select...",
  searchPlaceholder = "Search...",
  emptyText = "No results found.",
  disabled,
  loading,
  clearable = true,
  className,
  triggerClassName,
}: Props) {
  const [open, setOpen] = useState(false);

  const normalized: SearchableSelectOption[] = useMemo(() => {
    return (options || []).map((o) =>
      typeof o === "string" ? { value: o, label: o } : o
    );
  }, [options]);

  const selected = normalized.find((o) => o.value === value);

  return (
    <div className={cn("relative", className)}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            disabled={disabled || loading}
            className={cn(
              "h-9 w-full justify-between text-xs font-normal",
              !selected && "text-muted-foreground",
              triggerClassName
            )}
          >
            <span className="truncate">
              {loading ? "Loading..." : selected ? selected.label : placeholder}
            </span>
            <span className="flex items-center gap-1 shrink-0">
              {clearable && selected && !disabled && !loading && (
                <X
                  className="h-3.5 w-3.5 opacity-60 hover:opacity-100"
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    onChange("");
                  }}
                />
              )}
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin opacity-50" />
              ) : (
                <ChevronsUpDown className="h-3.5 w-3.5 opacity-50" />
              )}
            </span>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
          <Command
            filter={(itemValue, search) => {
              // itemValue is the option label (lowercased by cmdk)
              if (!search) return 1;
              return itemValue.toLowerCase().includes(search.toLowerCase()) ? 1 : 0;
            }}
          >
            <CommandInput placeholder={searchPlaceholder} className="h-9 text-xs" />
            <CommandList>
              <CommandEmpty className="py-4 text-center text-xs text-muted-foreground">
                {emptyText}
              </CommandEmpty>
              <CommandGroup>
                {normalized.map((opt) => (
                  <CommandItem
                    key={opt.value}
                    value={opt.label}
                    onSelect={() => {
                      onChange(opt.value === value ? "" : opt.value);
                      setOpen(false);
                    }}
                    className="text-xs cursor-pointer"
                  >
                    <Check
                      className={cn(
                        "mr-2 h-3.5 w-3.5",
                        value === opt.value ? "opacity-100" : "opacity-0"
                      )}
                    />
                    {opt.label}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
