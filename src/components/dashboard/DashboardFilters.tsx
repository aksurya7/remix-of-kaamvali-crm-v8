import { Button } from "@/components/ui/button";
import { Filter } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useServiceCategories } from "@/hooks/useServiceCategories";
import { Badge } from "@/components/ui/badge";
import DateRangeFilter from "@/components/shared/DateRangeFilter";
import {
  resolveDateRange,
  type DateRangeValue,
  DEFAULT_DATE_RANGE,
} from "@/lib/filters/dateRange";

export interface DashboardFilterState {
  /** Canonical operational date range — backwards-compat resolves to { from, to } where needed. */
  range: DateRangeValue;
  /** Concrete { from, to } resolved from `range` for consumers that need Date objects. */
  dateRange: { from: Date; to: Date };
  location: string;
  services: string[];
}

interface Props {
  filters: DashboardFilterState;
  onChange: (f: DashboardFilterState) => void;
}

/** Build a DashboardFilterState from a DateRangeValue, keeping legacy `dateRange` populated. */
export function buildDashboardFilterState(
  partial: Partial<DashboardFilterState> & { range?: DateRangeValue },
): DashboardFilterState {
  const range = partial.range ?? DEFAULT_DATE_RANGE;
  const resolved = resolveDateRange(range);
  return {
    range,
    dateRange: resolved
      ? { from: resolved.from, to: resolved.to }
      : { from: new Date(0), to: new Date() },
    location: partial.location ?? "",
    services: partial.services ?? [],
  };
}

export default function DashboardFilters({ filters, onChange }: Props) {
  const { categories } = useServiceCategories();

  const handleRangeChange = (v: DateRangeValue | null) => {
    const next = v ?? DEFAULT_DATE_RANGE;
    onChange(buildDashboardFilterState({ ...filters, range: next }));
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

        <DateRangeFilter
          value={filters.range}
          onChange={handleRangeChange}
          enableCompare
        />

        <Input
          placeholder="Location..."
          value={filters.location}
          onChange={(e) => onChange({ ...filters, location: e.target.value })}
          className="h-8 w-36 text-xs"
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
