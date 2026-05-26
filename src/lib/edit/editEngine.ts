// PHASE EDIT.1 — Canonical Edit Engine (pilot)
// Single mutation pipeline for section-based edits. All future entity edits
// should route through here. Do not call supabase.from(...).update() directly
// from feature components — extend this engine instead.

import { supabase } from "@/integrations/supabase/client";

export type CanonicalEntity = "maid" | "client" | "contract" | "requirement" | "task" | "payment" | "replacement";

/** Table mapping — engines targets across canonical entities. */
const TABLE_MAP: Partial<Record<CanonicalEntity, string>> = {
  maid: "maids",
  client: "clients",
  contract: "contracts",
  requirement: "client_requirements",
};



export interface FieldChange {
  field: string;
  oldValue: any;
  newValue: any;
}

export interface SaveContext {
  entity: CanonicalEntity;
  recordId: string;
  sectionKey: string;
  reason: string;
  reasonNote?: string;
  changedBy?: string;
}

export interface ValidationError {
  field: string;
  message: string;
}

/* ──────────────────────────────────────────────────────────────────────── */
/* Diff                                                                     */
/* ──────────────────────────────────────────────────────────────────────── */

/** Normalize a value for comparison — arrays stringified, null/undefined unified. */
function normalize(v: any): string {
  if (v == null || v === "") return "";
  if (Array.isArray(v)) return JSON.stringify([...v].sort());
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

/** Compute the field-level diff between two value maps. */
export function buildDiff(
  original: Record<string, any>,
  next: Record<string, any>,
  fields: string[]
): FieldChange[] {
  const changes: FieldChange[] = [];
  for (const f of fields) {
    if (normalize(original[f]) !== normalize(next[f])) {
      changes.push({ field: f, oldValue: original[f] ?? null, newValue: next[f] ?? null });
    }
  }
  return changes;
}

/* ──────────────────────────────────────────────────────────────────────── */
/* Validation                                                               */
/* ──────────────────────────────────────────────────────────────────────── */

export interface ValidatorCtx {
  entity: CanonicalEntity;
  recordId: string;
}

export type Validator = (
  value: any,
  allValues: Record<string, any>,
  ctx?: ValidatorCtx,
) => string | null | Promise<string | null>;

export async function validateChanges(
  next: Record<string, any>,
  validators: Record<string, Validator | undefined>,
  ctx?: ValidatorCtx,
): Promise<ValidationError[]> {
  const errors: ValidationError[] = [];
  for (const [field, validator] of Object.entries(validators)) {
    if (!validator) continue;
    const msg = await validator(next[field], next, ctx);
    if (msg) errors.push({ field, message: msg });
  }
  return errors;
}

/* ──────────────────────────────────────────────────────────────────────── */
/* Audit logging                                                            */
/* ──────────────────────────────────────────────────────────────────────── */

export async function logEntityChanges(ctx: SaveContext, changes: FieldChange[]) {
  if (!changes.length) return;
  const reasonText = ctx.reasonNote ? `${ctx.reason} — ${ctx.reasonNote}` : ctx.reason;
  const rows = changes.map((c) => ({
    entity_id: ctx.recordId,
    entity_type: ctx.entity,
    field_name: `${ctx.sectionKey}.${c.field}`,
    old_value: c.oldValue == null ? null : (typeof c.oldValue === "object" ? JSON.stringify(c.oldValue) : String(c.oldValue)),
    new_value: c.newValue == null ? null : (typeof c.newValue === "object" ? JSON.stringify(c.newValue) : String(c.newValue)),
    reason: reasonText,
    changed_by: ctx.changedBy || "Admin",
  }));
  await supabase.from("change_logs").insert(rows);
}

/* ──────────────────────────────────────────────────────────────────────── */
/* Save pipeline                                                            */
/* ──────────────────────────────────────────────────────────────────────── */

export interface SaveResult {
  ok: boolean;
  changes: FieldChange[];
  error?: string;
}

/**
 * Single canonical save. Performs:
 *  1. diff (caller pre-computes via buildDiff)
 *  2. UPDATE on the entity table for changed fields only
 *  3. insert change_logs rows for each diff entry
 *
 * Stale-overwrite protection: we only push the changed columns, never the
 * full record, so concurrent edits to other fields are preserved.
 */
export async function saveEntityChanges(
  ctx: SaveContext,
  changes: FieldChange[]
): Promise<SaveResult> {
  if (!changes.length) return { ok: true, changes: [] };

  const table = TABLE_MAP[ctx.entity];
  if (!table) return { ok: false, changes, error: `Entity "${ctx.entity}" not wired into edit engine yet` };

  const patch: Record<string, any> = {};
  for (const c of changes) patch[c.field] = c.newValue;

  // Stamp availability_updated_by when any availability lifecycle field is edited
  // (DB trigger handles availability_updated_at).
  if (ctx.entity === "maid") {
    const AVAIL_FIELDS = new Set([
      "availability_state","available_from","next_followup_date",
      "availability_reason_id","availability_note","available_now",
    ]);
    if (changes.some((c) => AVAIL_FIELDS.has(c.field))) {
      patch.availability_updated_by = ctx.changedBy || "Admin";
    }
  }

  const { data, error } = await (supabase.from as any)(table)
    .update(patch)
    .eq("id", ctx.recordId)
    .select("id");
  if (error) return { ok: false, changes, error: error.message };
  if (!data || data.length === 0) {
    return {
      ok: false,
      changes,
      error: "Save blocked — no rows updated (likely permission/RLS issue). Please sign in and retry.",
    };
  }

  await logEntityChanges(ctx, changes);
  return { ok: true, changes };
}
