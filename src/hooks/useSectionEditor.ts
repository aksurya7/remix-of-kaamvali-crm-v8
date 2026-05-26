// PHASE EDIT.1 — Section editor state hook (pilot)
// Wraps dirty tracking + validation + save pipeline for a single section.

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  buildDiff,
  saveEntityChanges,
  validateChanges,
  type CanonicalEntity,
  type FieldChange,
  type ValidationError,
} from "@/lib/edit/editEngine";
import type { SectionEditConfig } from "@/lib/edit/sectionFieldConfigs";

export interface UseSectionEditorOpts {
  entity: CanonicalEntity;
  recordId: string;
  config: SectionEditConfig;
  /** Current persisted record — also acts as the dirty-tracking baseline. */
  record: Record<string, any>;
  onSaved?: (next: Record<string, any>, changes: FieldChange[]) => void;
}

export function useSectionEditor({ entity, recordId, config, record, onSaved }: UseSectionEditorOpts) {
  const fieldKeys = useMemo(() => config.fields.map((f) => f.field), [config]);

  // baseline snapshot — only refreshes when the underlying record id changes
  // or after a successful save (handled in commit).
  const [baseline, setBaseline] = useState<Record<string, any>>(() =>
    pickFields(record, fieldKeys)
  );
  const [values, setValues] = useState<Record<string, any>>(() => pickFields(record, fieldKeys));
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<ValidationError[]>([]);

  // Re-sync baseline if the parent reloads the record with a different id.
  useEffect(() => {
    setBaseline(pickFields(record, fieldKeys));
    setValues(pickFields(record, fieldKeys));
    setEditing(false);
    setErrors([]);
  }, [recordId]); // intentional: only on id change

  const setField = useCallback((field: string, val: any) => {
    setValues((prev) => ({ ...prev, [field]: val }));
    setErrors((prev) => prev.filter((e) => e.field !== field));
  }, []);

  const changes: FieldChange[] = useMemo(
    () => buildDiff(baseline, values, fieldKeys),
    [baseline, values, fieldKeys]
  );
  const isDirty = changes.length > 0;

  const validate = useCallback(async (): Promise<ValidationError[]> => {
    const validators: Record<string, any> = {};
    for (const f of config.fields) if (f.validate) validators[f.field] = f.validate;
    const errs = await validateChanges(values, validators, { entity, recordId });
    setErrors(errs);
    return errs;
  }, [config.fields, values, entity, recordId]);

  const discard = useCallback(() => {
    setValues({ ...baseline });
    setErrors([]);
    setEditing(false);
  }, [baseline]);

  const commit = useCallback(
    async (reason: string, reasonNote?: string) => {
      if (!isDirty) return { ok: true, changes: [] as FieldChange[] };
      setSaving(true);
      const res = await saveEntityChanges(
        { entity, recordId, sectionKey: config.sectionKey, reason, reasonNote },
        changes
      );
      setSaving(false);
      if (res.ok) {
        const nextBaseline = { ...baseline, ...Object.fromEntries(changes.map((c) => [c.field, c.newValue])) };
        setBaseline(nextBaseline);
        setEditing(false);
        onSaved?.(nextBaseline, changes);
      }
      return res;
    },
    [entity, recordId, config.sectionKey, baseline, changes, isDirty, onSaved]
  );

  // Browser-level unsaved-changes guard
  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  return {
    editing,
    setEditing,
    values,
    setField,
    changes,
    isDirty,
    errors,
    saving,
    validate,
    discard,
    commit,
  };
}

function pickFields(record: Record<string, any>, fields: string[]) {
  const out: Record<string, any> = {};
  for (const f of fields) out[f] = record?.[f] ?? null;
  return out;
}
