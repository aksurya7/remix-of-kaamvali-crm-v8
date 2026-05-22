// PHASE EDIT.1 — Canonical section editor (pilot)
// One component renders a section as read-only OR editable, with sticky
// save bar, dirty tracking, validation, reason capture, and audit logging.
//
// Future entity sections plug in by registering a SectionEditConfig in
// src/lib/edit/sectionFieldConfigs.ts — no new component required.

import { useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Edit, X, Save, Pencil } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useSectionEditor } from "@/hooks/useSectionEditor";
import { getSectionConfig } from "@/lib/edit/sectionFieldConfigs";
import type { CanonicalEntity } from "@/lib/edit/editEngine";
import FieldEditor from "./FieldEditor";
import EditReasonDialog from "./EditReasonDialog";
import { useState } from "react";
import { formatReadValue } from "@/lib/edit/readFormat";

interface Props {
  entity: CanonicalEntity & ("maid" | "client");
  sectionKey: string;
  recordId: string;
  /** Full entity record — used as baseline for dirty tracking. */
  record: Record<string, any>;
  onSaved?: (next: Record<string, any>) => void;
}

export default function SectionEditor({ entity, sectionKey, recordId, record, onSaved }: Props) {
  const config = getSectionConfig(entity, sectionKey);
  const { toast } = useToast();
  const [reasonOpen, setReasonOpen] = useState(false);

  if (!config) {
    return (
      <Card><CardContent className="p-4 text-xs text-muted-foreground">
        No editor configured for {entity}/{sectionKey}
      </CardContent></Card>
    );
  }

  const editor = useSectionEditor({
    entity,
    recordId,
    config,
    record,
    onSaved: (next) => onSaved?.({ ...record, ...next }),
  });

  const fieldLabelMap = useMemo(
    () => Object.fromEntries(config.fields.map((f) => [f.field, f.label])),
    [config]
  );

  const handleSaveClick = () => {
    const errs = editor.validate();
    if (errs.length) {
      toast({ title: "Please fix validation errors", variant: "destructive" });
      return;
    }
    if (!editor.isDirty) {
      toast({ title: "No changes to save" });
      return;
    }
    setReasonOpen(true);
  };

  const handleConfirmReason = async (reason: string, note: string) => {
    const res = await editor.commit(reason, note);
    if (res.ok) {
      toast({ title: "Saved", description: `${res.changes.length} field(s) updated.` });
      setReasonOpen(false);
    } else {
      toast({ title: "Save failed", description: res.error, variant: "destructive" });
    }
  };

  const changedSet = new Set(editor.changes.map((c) => c.field));
  const errorMap = Object.fromEntries(editor.errors.map((e) => [e.field, e.message]));

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-4 sm:p-5 space-y-4">
        <header className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-primary">{config.title}</h3>
            {config.description && (
              <p className="text-[11px] text-muted-foreground mt-0.5">{config.description}</p>
            )}
          </div>
          {!editor.editing ? (
            <Button size="sm" variant="outline" onClick={() => editor.setEditing(true)}>
              <Edit className="h-3 w-3 mr-1" /> Edit
            </Button>
          ) : (
            <Badge variant="outline" className="text-[10px] gap-1">
              <Pencil className="h-3 w-3" /> Editing
            </Badge>
          )}
        </header>

        {/* Read-only view */}
        {!editor.editing && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
            {config.fields.map((f) => {
              const v = record?.[f.field];
              const display = formatReadValue(v, f.input);
              return (
                <div key={f.field} className={f.span === 2 ? "sm:col-span-2" : ""}>
                  <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{f.label}</div>
                  <div className="text-sm text-foreground mt-0.5 break-words">
                    {display ?? <span className="text-muted-foreground italic">—</span>}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Edit view */}
        {editor.editing && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
            {config.fields.map((f) => (
              <FieldEditor
                key={f.field}
                config={f}
                value={editor.values[f.field]}
                onChange={(v) => editor.setField(f.field, v)}
                error={errorMap[f.field]}
                changed={changedSet.has(f.field)}
              />
            ))}
          </div>
        )}
      </CardContent>

      {/* Sticky save bar */}
      {editor.editing && (
        <div className="sticky bottom-0 z-10 border-t bg-background/95 backdrop-blur px-4 py-2.5 flex items-center justify-between gap-2">
          <div className="text-xs text-muted-foreground">
            {editor.isDirty ? (
              <>
                <span className="font-medium text-foreground">{editor.changes.length}</span> unsaved change{editor.changes.length === 1 ? "" : "s"}
              </>
            ) : (
              "No changes yet"
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" onClick={editor.discard} disabled={editor.saving}>
              <X className="h-3 w-3 mr-1" /> Discard
            </Button>
            <Button size="sm" onClick={handleSaveClick} disabled={!editor.isDirty || editor.saving}>
              <Save className="h-3 w-3 mr-1" /> Save changes
            </Button>
          </div>
        </div>
      )}

      <EditReasonDialog
        open={reasonOpen}
        changes={editor.changes}
        fieldLabelMap={fieldLabelMap}
        saving={editor.saving}
        onCancel={() => setReasonOpen(false)}
        onConfirm={handleConfirmReason}
      />
    </Card>
  );
}
