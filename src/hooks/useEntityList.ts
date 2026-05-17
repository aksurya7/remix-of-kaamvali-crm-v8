// Phase C.1 — useEntityList
// React Query hook for server-side filter/sort/pagination via FieldRegistry + QueryBuilder.
// Phase C.2.2.a — stable query keys (sorted filter serialization) + perf instrumentation.
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { buildListQuery } from "@/lib/filters/queryBuilder";
import type { FieldRegistry, ListQueryParams } from "@/lib/filters/types";
import { serializeFilters } from "@/lib/filters/urlSync";
import { recordQueryMetric } from "@/lib/perf/queryMetrics";

export interface UseEntityListResult<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  isLoading: boolean;
  isFetching: boolean;
  error: unknown;
  refetch: () => void;
}

export function useEntityList<T = any>(
  registry: FieldRegistry,
  params: ListQueryParams,
  options?: { selectClause?: string; enabled?: boolean },
): UseEntityListResult<T> {
  const pageSize = params.pageSize ?? 50;
  const page = params.page ?? 0;
  const filters = params.filters ?? [];
  const search = params.search ?? "";
  const sort = params.sort ?? registry.defaultSort ?? null;

  // Stable key: filters serialized in sorted-field order; sort/search canonical.
  const queryKey = [
    "entity-list",
    registry.entity,
    serializeFilters(filters),
    search,
    sort ? `${sort.column}:${sort.ascending ? "asc" : "desc"}` : "",
    page,
    pageSize,
    options?.selectClause ?? "*",
  ];

  const lastSampledRef = useRef<number>(0);

  const q = useQuery({
    queryKey,
    queryFn: async () => {
      const t0 = performance.now();
      const qb = buildListQuery(
        registry,
        { filters, search, sort: sort ?? undefined, page, pageSize },
        options?.selectClause ?? "*",
      );
      const { data, error, count } = await qb;
      const durationMs = Math.round(performance.now() - t0);
      if (error) throw error;
      const rows = (data ?? []) as T[];
      // Avoid duplicate samples for cached/instant responses re-emitting.
      if (durationMs >= 1 && Date.now() - lastSampledRef.current > 50) {
        lastSampledRef.current = Date.now();
        recordQueryMetric({
          entity: registry.entity,
          durationMs,
          rows: rows.length,
          total: count ?? 0,
          page,
          filtersCount: filters.length,
          hasSearch: !!search,
          at: Date.now(),
        });
      }
      return { rows, total: count ?? 0 };
    },
    enabled: options?.enabled !== false,
    placeholderData: keepPreviousData,
    staleTime: 10_000,
  });

  // Ensure metric flows even when queryFn doesn't re-run but data updates.
  useEffect(() => {
    /* no-op — kept for future render-side instrumentation */
  }, [q.dataUpdatedAt]);

  return {
    data: q.data?.rows ?? [],
    total: q.data?.total ?? 0,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil((q.data?.total ?? 0) / pageSize)),
    isLoading: q.isLoading,
    isFetching: q.isFetching,
    error: q.error,
    refetch: q.refetch,
  };
}
