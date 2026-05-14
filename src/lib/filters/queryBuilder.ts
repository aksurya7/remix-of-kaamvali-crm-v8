// Phase C.1 — QueryBuilder
// Translates AppliedFilter[] + search + sort + pagination into a Supabase query.
import { supabase } from "@/integrations/supabase/client";
import type { AppliedFilter, FieldRegistry, ListQueryParams } from "./types";

function applyFilter(qb: any, registry: FieldRegistry, f: AppliedFilter) {
  const def = registry.fields[f.field];
  if (!def || def.clientOnly) return qb;
  const col = def.column;
  const v = f.value;

  switch (f.op) {
    case "eq":        return v === undefined || v === null || v === "" ? qb : qb.eq(col, v);
    case "neq":       return qb.neq(col, v);
    case "ilike":     return v ? qb.ilike(col, `%${v}%`) : qb;
    case "starts":    return v ? qb.ilike(col, `${v}%`) : qb;
    case "in":        return Array.isArray(v) && v.length ? qb.in(col, v) : qb;
    case "contains":  return Array.isArray(v) && v.length ? qb.contains(col, v) : qb;
    case "overlaps":  return Array.isArray(v) && v.length ? qb.overlaps(col, v) : qb;
    case "gte":       return v !== undefined && v !== "" && v !== null ? qb.gte(col, v) : qb;
    case "lte":       return v !== undefined && v !== "" && v !== null ? qb.lte(col, v) : qb;
    case "between": {
      let q = qb;
      if (v?.min !== undefined && v.min !== "" && v.min !== null) q = q.gte(col, v.min);
      if (v?.max !== undefined && v.max !== "" && v.max !== null) q = q.lte(col, v.max);
      return q;
    }
    case "is_null":   return qb.is(col, null);
    case "not_null":  return qb.not(col, "is", null);
    default:          return qb;
  }
}

/** Builds a Supabase select query with count+range. */
export function buildListQuery(
  registry: FieldRegistry,
  params: ListQueryParams,
  selectClause = "*",
) {
  const { filters = [], search, sort, page = 0, pageSize = 50 } = params;

  let qb: any = (supabase as any).from(registry.entity).select(selectClause, { count: "exact" });
  if (registry.baseFilter) qb = registry.baseFilter(qb);

  for (const f of filters) qb = applyFilter(qb, registry, f);

  if (search && registry.searchColumns.length) {
    const s = search.replace(/[%,()]/g, " ").trim();
    if (s) {
      const or = registry.searchColumns.map((c) => `${c}.ilike.%${s}%`).join(",");
      qb = qb.or(or);
    }
  }

  const sortSpec = sort ?? registry.defaultSort;
  if (sortSpec) qb = qb.order(sortSpec.column, { ascending: sortSpec.ascending });

  const from = page * pageSize;
  const to = from + pageSize - 1;
  qb = qb.range(from, to);

  return qb;
}
