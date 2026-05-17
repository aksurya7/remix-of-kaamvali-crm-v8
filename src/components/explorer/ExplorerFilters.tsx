import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, X, SlidersHorizontal } from "lucide-react";
import FilterConditionBuilder, { FilterCondition, FilterDefinition } from "@/components/shared/FilterConditionBuilder";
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
  // Advanced conditions
  advancedConditions: FilterCondition[];
  setAdvancedConditions: (c: FilterCondition[]) => void;
  advancedDefinitions: FilterDefinition[];
}

export default function ExplorerFilters({
  search, setSearch,
  service, setService,
  location, setLocation,
  pipeline, setPipeline,
  contractStatus, setContractStatus,
  dateRange, setDateRange,
  clearFilters, hasFilters,
  categories, pipelineStages,
  advancedConditions, setAdvancedConditions, advancedDefinitions,
}: ExplorerFiltersProps) {
  const [showAdvanced, setShowAdvanced] = useState(advancedConditions.length > 0);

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

      {/* Row 2: Primary filters */}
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

        <Button
          variant={showAdvanced ? "secondary" : "outline"}
          size="sm"
          className="h-8 text-xs gap-1.5"
          onClick={() => setShowAdvanced(!showAdvanced)}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Advanced
          {advancedConditions.length > 0 && (
            <Badge variant="secondary" className="h-4 px-1 text-[9px] ml-0.5">{advancedConditions.length}</Badge>
          )}
        </Button>
      </div>

      {/* Row 3: Advanced filter builder */}
      {showAdvanced && (
        <div className="rounded-lg border border-border bg-muted/30 p-3">
          <FilterConditionBuilder
            definitions={advancedDefinitions}
            conditions={advancedConditions}
            onChange={setAdvancedConditions}
          />
        </div>
      )}
    </div>
  );
}
