import { supabase } from "@/integrations/supabase/client";

/**
 * Global value mapper.
 *
 * Loads master tables (areas, religions, cuisines) once per import run, then
 * resolves free-text CSV values to the canonical name from the DB. Values that
 * don't match are logged as `field_suggestions` so admins can review them —
 * never auto-inserted into the master tables.
 */

export type GlobalField = "area" | "religion" | "cuisine";

export interface GlobalMapper {
  /** Returns canonical name if known (case-insensitive), else null. */
  resolve(field: GlobalField, value: string | null | undefined): string | null;
  /** Records an unrecognized value (deduped per run). Caller flushes at end. */
  recordUnknown(field: GlobalField, value: string): void;
  /** Push collected unknown values into `field_suggestions`. Returns count logged. */
  flushSuggestions(createdBy?: string): Promise<number>;
}

const norm = (v: string) => v.trim().toLowerCase();

export async function loadGlobalMapper(): Promise<GlobalMapper> {
  const [areasRes, religionsRes, cuisinesRes] = await Promise.all([
    supabase.from("areas").select("name").eq("is_active", true),
    supabase.from("religions").select("name").eq("is_active", true),
    supabase.from("cuisines").select("name").eq("is_active", true),
  ]);

  const indexes: Record<GlobalField, Map<string, string>> = {
    area: new Map(),
    religion: new Map(),
    cuisine: new Map(),
  };
  (areasRes.data || []).forEach((r: any) => indexes.area.set(norm(r.name), r.name));
  (religionsRes.data || []).forEach((r: any) => indexes.religion.set(norm(r.name), r.name));
  (cuisinesRes.data || []).forEach((r: any) => indexes.cuisine.set(norm(r.name), r.name));

  const unknown: Record<GlobalField, Map<string, string>> = {
    area: new Map(),
    religion: new Map(),
    cuisine: new Map(),
  };

  return {
    resolve(field, value) {
      if (!value) return null;
      const key = norm(value);
      if (!key) return null;
      return indexes[field].get(key) ?? null;
    },
    recordUnknown(field, value) {
      const key = norm(value);
      if (!key) return;
      if (!indexes[field].has(key)) {
        unknown[field].set(key, value.trim());
      }
    },
    async flushSuggestions(createdBy = "CSV Import") {
      const payload: any[] = [];
      (Object.keys(unknown) as GlobalField[]).forEach((field) => {
        unknown[field].forEach((original) => {
          payload.push({
            field_name: field,
            value: original,
            created_by: createdBy,
            status: "pending",
          });
        });
      });
      if (payload.length === 0) return 0;
      const { error } = await supabase.from("field_suggestions").insert(payload);
      return error ? 0 : payload.length;
    },
  };
}

/** Helper: log a completed import run. Failures are swallowed. */
export async function logImport(params: {
  entity: "maid" | "client";
  rows_total: number;
  rows_success: number;
  rows_failed: number;
  rows_updated?: number;
  suggestions_logged?: number;
  created_by?: string;
  notes?: string;
}): Promise<void> {
  try {
    await supabase.from("import_logs").insert({
      entity: params.entity,
      rows_total: params.rows_total,
      rows_success: params.rows_success,
      rows_failed: params.rows_failed,
      rows_updated: params.rows_updated ?? 0,
      suggestions_logged: params.suggestions_logged ?? 0,
      created_by: params.created_by ?? "System",
      notes: params.notes ?? null,
    });
  } catch {
    /* don't block import on logging */
  }
}
