// Phase C.2.2.a — lightweight in-memory query metrics store.
// Captures recent useEntityList query timings for QA Center surfacing.
// Bounded ring buffer (last 50). No external deps. Subscribable.
export interface QueryMetric {
  entity: string;
  durationMs: number;
  rows: number;
  total: number;
  page: number;
  filtersCount: number;
  hasSearch: boolean;
  at: number; // epoch ms
}

const MAX = 50;
let buffer: QueryMetric[] = [];
const listeners = new Set<() => void>();

export function recordQueryMetric(m: QueryMetric) {
  buffer = [m, ...buffer].slice(0, MAX);
  listeners.forEach((l) => l());
}

export function getQueryMetrics(): QueryMetric[] {
  return buffer;
}

export function subscribeQueryMetrics(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function clearQueryMetrics() {
  buffer = [];
  listeners.forEach((l) => l());
}

/** Aggregate per-entity averages — handy for QA dashboards. */
export function summarizeByEntity() {
  const acc: Record<string, { count: number; avg: number; max: number }> = {};
  for (const m of buffer) {
    const a = acc[m.entity] ?? { count: 0, avg: 0, max: 0 };
    a.count += 1;
    a.avg = a.avg + (m.durationMs - a.avg) / a.count;
    a.max = Math.max(a.max, m.durationMs);
    acc[m.entity] = a;
  }
  return acc;
}
