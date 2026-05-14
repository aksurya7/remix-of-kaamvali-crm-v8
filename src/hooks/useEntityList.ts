// Phase C.1 — useEntityList
// React Query hook for server-side filter/sort/pagination via FieldRegistry + QueryBuilder.
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { buildListQuery } from "@/lib/filters/queryBuilder";
import type { FieldRegistry, ListQueryParams } from "@/lib/filters/types";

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

  const queryKey = [
    "entity-list",
    registry.entity,
    params.filters ?? [],
    params.search ?? "",
    params.sort ?? registry.defaultSort ?? null,
    page,
    pageSize,
    options?.selectClause ?? "*",
  ];

  const q = useQuery({
    queryKey,
    queryFn: async () => {
      const qb = buildListQuery(registry, { ...params, page, pageSize }, options?.selectClause ?? "*");
      const { data, error, count } = await qb;
      if (error) throw error;
      return { rows: (data ?? []) as T[], total: count ?? 0 };
    },
    enabled: options?.enabled !== false,
    placeholderData: keepPreviousData,
    staleTime: 10_000,
  });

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
