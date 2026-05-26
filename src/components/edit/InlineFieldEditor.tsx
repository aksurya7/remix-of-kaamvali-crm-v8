// PHASE EDIT.1C — In-place inline editor primitive
// Stability fix: read ↔ edit swap happens in the SAME slot with the SAME
// outer dimensions so the parent grid never reflows and the page never
// scroll-jumps. The label row is fixed-height, the value row has a stable
// min-height, and edit-mode action buttons render inline (not below the
// input) to keep total row height constant.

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
  value: any;
  config: EditorFieldConfig;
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

  useEffect(() => { if (!editing) setDraft(value); }, [value, editing]);

  const diff = buildDiff({ [config.field]: value }, { [config.field]: draft }, [config.field]);
  const dirty = diff.length > 0;

  useEffect(() => { onDirtyChange?.(config.field, dirty); }, [dirty, config.field, onDirtyChange]);

  useEffect(() => {
    if (!editing || !dirty) return;
    const handler = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [editing, dirty]);

  const startEdit = () => { setDraft(value); setError(null); setEditing(true); };
  const cancel = () => { setDraft(value); setError(null); setEditing(false); };

  const [validating, setValidating] = useState(false);
  const handleSaveClick = async () => {
    if (config.validate) {
      setValidating(true);
      const errs = await validateChanges(
        { [config.field]: draft },
        { [config.field]: config.validate },
        { entity, recordId },
      );
      setValidating(false);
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
  const isTall = config.input === "textarea" || config.input === "chips";

  return (
    <div
      ref={wrapRef}
      className={cn(
        "group relative rounded-md px-2 py-1.5 transition-colors",
        // Stable outer height so grid rows don't reflow when toggling edit
        isTall ? "min-h-[84px]" : "min-h-[52px]",
        editing && "bg-muted/30 ring-1 ring-border",
        dirty && !editing && "ring-1 ring-primary/40",
        config.span === 2 ? "sm:col-span-2" : ""
      )}
      onKeyDown={editing ? onKey : undefined}
    >
      {/* Fixed-height label row — identical in read & edit modes */}
      <div className="flex items-center justify-between gap-2 h-4">
        <div className="text-[10px] uppercase tracking-wide text-muted-foreground truncate">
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
            className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity text-muted-foreground hover:text-primary p-0.5 -m-0.5 rounded"
          >
            <Pencil className="h-3 w-3" />
          </button>
        )}
      </div>

      {/* Value/Edit slot — same vertical position in both modes */}
      <div className="mt-1">
        {!editing ? (
          <div className="text-sm text-foreground break-words min-h-[20px]">
            {readDisplay ?? <span className="text-muted-foreground italic">—</span>}
          </div>
        ) : (
          <div className={cn("flex gap-1.5", isTall ? "flex-col" : "items-start")}>
            <div className="flex-1 min-w-0">
              <InlineInputShell
                config={config}
                value={draft}
                onChange={(v) => { setDraft(v); setError(null); }}
                error={error || undefined}
              />
            </div>
            <div className={cn("flex items-center gap-1 shrink-0", isTall && "justify-end")}>
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7"
                onClick={cancel}
                disabled={saving}
                aria-label="Cancel"
                tabIndex={-1}
              >
                <X className="h-3.5 w-3.5" />
              </Button>
              <Button
                size="icon"
                variant="default"
                className="h-7 w-7"
                onClick={handleSaveClick}
                disabled={saving || validating || !dirty}
                aria-label="Save"
              >
                {(saving || validating) ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
              </Button>
            </div>
          </div>
        )}
      </div>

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

function InlineInputShell({
  config, value, onChange, error,
}: { config: EditorFieldConfig; value: any; onChange: (v: any) => void; error?: string }) {
  // Hide FieldEditor's internal label (we render our own compact label above)
  // and force compact heights so the inline control matches read-mode height.
  const stripped: EditorFieldConfig = { ...config, label: "", span: 1, hint: undefined };
  return (
    <div className="[&_label]:hidden [&_input]:h-8 [&_button[role=combobox]]:h-8 [&_textarea]:min-h-[60px] [&_input]:text-sm [&_button[role=combobox]]:text-sm">
      <FieldEditor config={stripped} value={value} onChange={onChange} error={error} changed />
    </div>
  );
}
