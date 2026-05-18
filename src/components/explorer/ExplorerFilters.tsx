import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, X } from "lucide-react";
import DateRangeFilter from "@/components/shared/DateRangeFilter";
import type { DateRangeValue } from "@/lib/filters/dateRange";

interface ExplorerFiltersProps {
  search: string;
  setSearch: (v: string) => void;
  service: string;
  setService: (v: string) => void;
  location: string;
  setLocation: (v: string) => void;
  pipeline: string;
  setPipeline: (v: string) => void;
  contractStatus: string;
  setContractStatus: (v: string) => void;
  /** Canonical operational date range (preset/custom + optional compare). */
  dateRange: DateRangeValue | null;
  setDateRange: (v: DateRangeValue | null) => void;
  clearFilters: () => void;
  hasFilters: boolean;
  categories: { key: string; label: string; icon: string }[];
  pipelineStages: string[];
}

/**
 * Quick filters row — search + a few operational selects + date range.
 * All deep/advanced filtering lives in <RegistryFilterSection /> below this.
 * There is intentionally only ONE "Add Filter" UX on the Filters page now.
 */
export default function ExplorerFilters({
  search, setSearch,
  service, setService,
  location, setLocation,
  pipeline, setPipeline,
  contractStatus, setContractStatus,
  dateRange, setDateRange,
  clearFilters, hasFilters,
  categories, pipelineStages,
}: ExplorerFiltersProps) {
  return (
    <div className="space-y-3">
      {/* Row 1: Search bar */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search name, phone, ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 pl-8 text-sm"
          />
        </div>
        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={clearFilters} className="text-xs gap-1 text-destructive">
            <X className="h-3 w-3" /> Clear All
          </Button>
        )}
      </div>

      {/* Row 2: Quick filters */}
      <div className="flex flex-wrap items-center gap-2">
        <Select value={service || "__all__"} onValueChange={(v) => setService(v === "__all__" ? "" : v)}>
          <SelectTrigger className="h-8 w-40 text-xs">
            <SelectValue placeholder="All Services" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">All Services</SelectItem>
            {categories.map((svc) => (
              <SelectItem key={svc.key} value={svc.key}>{svc.icon} {svc.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Input
          placeholder="Location..."
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          className="h-8 w-36 text-xs"
        />

        <Select value={pipeline || "__all__"} onValueChange={(v) => setPipeline(v === "__all__" ? "" : v)}>
          <SelectTrigger className="h-8 w-36 text-xs">
            <SelectValue placeholder="All Stages" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">All Stages</SelectItem>
            {pipelineStages.map((stage) => (
              <SelectItem key={stage} value={stage}>{stage}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={contractStatus || "__all__"} onValueChange={(v) => setContractStatus(v === "__all__" ? "" : v)}>
          <SelectTrigger className="h-8 w-36 text-xs">
            <SelectValue placeholder="Contract Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">All Contracts</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>

        <DateRangeFilter value={dateRange} onChange={setDateRange} clearable enableCompare />
      </div>
    </div>
  );
}
