// PHASE EDIT.1A — Inline (per-field) editor primitive
// Stable read-mode row with a hover-revealed pencil. Clicking the pencil
// swaps the value cell with an input + Save/Cancel — only that single
// field becomes editable. Save routes through the canonical edit engine
// from EDIT.1 and triggers reason capture for the audit log.

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Pencil, Check, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import FieldEditor from "./FieldEditor";
import EditReasonDialog from "./EditReasonDialog";
import {
  buildDiff,
  saveEntityChanges,
  validateChanges,
  type CanonicalEntity,
} from "@/lib/edit/editEngine";
import { formatReadValue } from "@/lib/edit/readFormat";
import type { EditorFieldConfig } from "@/lib/edit/sectionFieldConfigs";
import type { EditReasonCategory } from "@/hooks/useEditReasons";

interface Props {
  entity: CanonicalEntity & ("maid" | "client");
  sectionKey: string;
  recordId: string;
  /** Current persisted value */
  value: any;
  config: EditorFieldConfig;
  /** Category used to scope edit_reasons vocab */
  reasonCategory?: EditReasonCategory;
  onSaved?: (field: string, newValue: any) => void;
  onDirtyChange?: (field: string, dirty: boolean) => void;
}

export default function InlineFieldEditor({
  entity, sectionKey, recordId, value, config,
  reasonCategory, onSaved, onDirtyChange,
}: Props) {
  const { toast } = useToast();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<any>(value);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [reasonOpen, setReasonOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  // Re-sync draft when external value changes (e.g. parent reloads)
  useEffect(() => { if (!editing) setDraft(value); }, [value, editing]);

  const diff = buildDiff({ [config.field]: value }, { [config.field]: draft }, [config.field]);
  const dirty = diff.length > 0;

  useEffect(() => { onDirtyChange?.(config.field, dirty); }, [dirty, config.field, onDirtyChange]);

  // Browser-level unsaved-changes guard while this field is being edited
  useEffect(() => {
    if (!editing || !dirty) return;
    const handler = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [editing, dirty]);

  const startEdit = () => {
    setDraft(value);
    setError(null);
    setEditing(true);
  };

  const cancel = () => {
    setDraft(value);
    setError(null);
    setEditing(false);
  };

  const handleSaveClick = () => {
    if (config.validate) {
      const errs = validateChanges({ [config.field]: draft }, { [config.field]: config.validate });
      if (errs.length) { setError(errs[0].message); return; }
    }
    if (!dirty) { setEditing(false); return; }
    setReasonOpen(true);
  };

  const commit = async (reason: string, note: string) => {
    setSaving(true);
    const res = await saveEntityChanges(
      { entity, recordId, sectionKey, reason, reasonNote: note },
      diff
    );
    setSaving(false);
    if (!res.ok) {
      toast({ title: "Save failed", description: res.error, variant: "destructive" });
      return;
    }
    toast({ title: "Saved", description: `${config.label} updated.` });
    setReasonOpen(false);
    setEditing(false);
    onSaved?.(config.field, draft);
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Enter" && config.input !== "textarea" && config.input !== "chips") {
      e.preventDefault();
      handleSaveClick();
    } else if (e.key === "Escape") {
      e.preventDefault();
      cancel();
    }
  };

  const readDisplay = formatReadValue(value, config.input);

  return (
    <div
      ref={wrapRef}
      className={cn(
        "group rounded-md px-2 py-1.5 -mx-2 transition-colors",
        editing && "bg-muted/30 ring-1 ring-border",
        dirty && !editing && "ring-1 ring-primary/40",
        config.span === 2 ? "sm:col-span-2" : ""
      )}
      onKeyDown={editing ? onKey : undefined}
    >
      <div className="flex items-center justify-between gap-2 mb-0.5">
        <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
          {config.label}
          {dirty && !editing && (
            <span className="ml-1.5 text-primary normal-case">• pending</span>
          )}
        </div>
        {!editing && (
          <button
            type="button"
            onClick={startEdit}
            aria-label={`Edit ${config.label}`}
            className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity text-muted-foreground hover:text-primary p-1 -m-1 rounded"
          >
            <Pencil className="h-3 w-3" />
          </button>
        )}
      </div>

      {!editing ? (
        <div className="text-sm text-foreground break-words min-h-[20px]">
          {readDisplay ?? <span className="text-muted-foreground italic">—</span>}
        </div>
      ) : (
        <div className="space-y-1.5">
          <InlineInputShell
            config={config}
            value={draft}
            onChange={(v) => { setDraft(v); setError(null); }}
            error={error || undefined}
          />
          <div className="flex items-center justify-end gap-1">
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7"
              onClick={cancel}
              disabled={saving}
              aria-label="Cancel"
            >
              <X className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="icon"
              variant="default"
              className="h-7 w-7"
              onClick={handleSaveClick}
              disabled={saving || !dirty}
              aria-label="Save"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
            </Button>
          </div>
        </div>
      )}

      <EditReasonDialog
        open={reasonOpen}
        changes={diff}
        fieldLabelMap={{ [config.field]: config.label }}
        category={reasonCategory ?? (entity as EditReasonCategory)}
        saving={saving}
        onCancel={() => setReasonOpen(false)}
        onConfirm={commit}
      />
    </div>
  );
}

/**
 * Reuses the existing FieldEditor renderer but hides its outer label
 * (we render our own compact label in the row above) by passing a config
 * with empty label — FieldEditor still renders a tiny label, so we wrap
 * it to suppress visually via CSS.
 */
function InlineInputShell({
  config, value, onChange, error,
}: { config: EditorFieldConfig; value: any; onChange: (v: any) => void; error?: string }) {
  // We pass a stripped-label config so FieldEditor's internal Label isn't
  // visually duplicated. The wrapper enforces span=1 (parent grid handles span).
  const stripped: EditorFieldConfig = { ...config, label: "", span: 1, hint: undefined };
  return (
    <div className="[&>div>label]:hidden">
      <FieldEditor config={stripped} value={value} onChange={onChange} error={error} changed />
    </div>
  );
}
