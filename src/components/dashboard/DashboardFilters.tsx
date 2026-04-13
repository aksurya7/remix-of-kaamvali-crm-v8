import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { CalendarIcon, Filter } from "lucide-react";
import { format, subDays, startOfMonth } from "date-fns";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { useServiceCategories } from "@/hooks/useServiceCategories";
import { Badge } from "@/components/ui/badge";

export interface DashboardFilterState {
  dateRange: { from: Date; to: Date };
  location: string;
  services: string[];
}

interface Props {
  filters: DashboardFilterState;
  onChange: (f: DashboardFilterState) => void;
}

const PRESETS = [
  { label: "Today", from: () => new Date(), to: () => new Date() },
  { label: "7 Days", from: () => subDays(new Date(), 7), to: () => new Date() },
  { label: "30 Days", from: () => subDays(new Date(), 30), to: () => new Date() },
  { label: "This Month", from: () => startOfMonth(new Date()), to: () => new Date() },
];

export default function DashboardFilters({ filters, onChange }: Props) {
  const { categories } = useServiceCategories();
  const [customOpen, setCustomOpen] = useState(false);

  const setPreset = (p: typeof PRESETS[0]) => {
    onChange({ ...filters, dateRange: { from: p.from(), to: p.to() } });
  };

  const toggleService = (key: string) => {
    const next = filters.services.includes(key)
      ? filters.services.filter((s) => s !== key)
      : [...filters.services, key];
    onChange({ ...filters, services: next });
  };

  return (
    <div className="mb-4 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Filter className="h-4 w-4 text-muted-foreground" />

        {PRESETS.map((p) => (
          <Button key={p.label} variant="outline" size="sm" className="h-7 text-xs" onClick={() => setPreset(p)}>
            {p.label}
          </Button>
        ))}

        <Popover open={customOpen} onOpenChange={setCustomOpen}>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm" className="h-7 text-xs gap-1">
              <CalendarIcon className="h-3 w-3" />
              {format(filters.dateRange.from, "dd MMM")} – {format(filters.dateRange.to, "dd MMM")}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="range"
              selected={{ from: filters.dateRange.from, to: filters.dateRange.to }}
              onSelect={(range) => {
                if (range?.from && range?.to) {
                  onChange({ ...filters, dateRange: { from: range.from, to: range.to } });
                  setCustomOpen(false);
                } else if (range?.from) {
                  onChange({ ...filters, dateRange: { from: range.from, to: range.from } });
                }
              }}
              numberOfMonths={2}
              className="p-3 pointer-events-auto"
            />
          </PopoverContent>
        </Popover>

        <Input
          placeholder="Location..."
          value={filters.location}
          onChange={(e) => onChange({ ...filters, location: e.target.value })}
          className="h-7 w-36 text-xs"
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        <Badge
          variant={filters.services.length === 0 ? "default" : "outline"}
          className="cursor-pointer text-xs"
          onClick={() => onChange({ ...filters, services: [] })}
        >
          All Services
        </Badge>
        {categories.map((svc) => (
          <Badge
            key={svc.key}
            variant={filters.services.includes(svc.key) ? "default" : "outline"}
            className="cursor-pointer text-xs"
            onClick={() => toggleService(svc.key)}
          >
            {svc.icon} {svc.label}
          </Badge>
        ))}
      </div>
    </div>
  );
}
