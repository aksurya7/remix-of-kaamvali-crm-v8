// Phase C.2.2.a — Canonical URL sync helpers for list pages.
// Foundation for future shared saved views / deep links / cross-page consistency.
//
// Serialization shape (URLSearchParams):
//   q       = search string
//   p       = page index (>0 only)
//   f       = JSON-encoded AppliedFilter[] (omitted when empty)
//   svc     = comma-joined service quick-filter keys (entity-specific, optional)
//
// Stable round-trip: encode(decode(x)) === x for canonical inputs.
import type { AppliedFilter } from "@/lib/filters/types";

export interface ListUrlState {
  search: string;
  page: number;
  filters: AppliedFilter[];
  services?: string[];
}

export function encodeListState(state: ListUrlState): URLSearchParams {
  const sp = new URLSearchParams();
  if (state.search) sp.set("q", state.search);
  if (state.page > 0) sp.set("p", String(state.page));
  if (state.filters.length) sp.set("f", JSON.stringify(state.filters));
  if (state.services?.length) sp.set("svc", state.services.join(","));
  return sp;
}

export function decodeListState(sp: URLSearchParams): ListUrlState {
  const filters = (() => {
    const raw = sp.get("f");
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as AppliedFilter[]) : [];
    } catch {
      return [];
    }
  })();
  const services = sp.get("svc")?.split(",").filter(Boolean);
  return {
    search: sp.get("q") ?? "",
    page: Number(sp.get("p") ?? 0) || 0,
    filters,
    services,
  };
}

/** Canonical, stable string form for query keys / equality checks. */
export function serializeFilters(filters: AppliedFilter[]): string {
  // sort by field for stable identity regardless of insertion order
  return JSON.stringify(
    [...filters].sort((a, b) => a.field.localeCompare(b.field)),
  );
}
