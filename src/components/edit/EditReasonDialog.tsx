// PHASE EDIT.1A — DB-driven reason capture before commit
// Replaces the static EDIT_REASON_PRESETS list with vocabulary loaded from
// the `edit_reasons` table. Honors `requires_note` per reason.

import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useEditReasons, type EditReasonCategory } from "@/hooks/useEditReasons";
import type { FieldChange } from "@/lib/edit/editEngine";

interface Props {
  open: boolean;
  changes: FieldChange[];
  fieldLabelMap: Record<string, string>;
  saving?: boolean;
  /** Vocab category — defaults to "general". */
  category?: EditReasonCategory;
  onCancel: () => void;
  onConfirm: (reason: string, note: string) => void;
}

export default function EditReasonDialog({
  open, changes, fieldLabelMap, saving, category = "general", onCancel, onConfirm,
}: Props) {
  const { reasons, loading } = useEditReasons(category);
  const [reasonId, setReasonId] = useState<string>("");
  const [note, setNote] = useState("");

  // Default-pick the first reason once the list loads / dialog opens
  useEffect(() => {
    if (open && reasons.length && !reasonId) setReasonId(reasons[0].id);
  }, [open, reasons, reasonId]);

  // Reset on close
  useEffect(() => { if (!open) { setReasonId(""); setNote(""); } }, [open]);

  const selected = useMemo(() => reasons.find((r) => r.id === reasonId), [reasons, reasonId]);
  const noteRequired = !!selected?.requires_note;
  const canSave = !!selected && (!noteRequired || note.trim().length > 0);

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onCancel(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Reason for change</DialogTitle>
          <DialogDescription>
            {changes.length} field{changes.length === 1 ? "" : "s"} will be updated and logged.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="rounded-md border bg-muted/30 px-3 py-2 max-h-32 overflow-auto">
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">Changed fields</div>
            <div className="flex flex-wrap gap-1">
              {changes.map((c) => (
                <Badge key={c.field} variant="outline" className="text-[11px] font-normal">
                  {fieldLabelMap[c.field] || c.field}
                </Badge>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Reason *</Label>
            <Select value={reasonId} onValueChange={setReasonId} disabled={loading || saving}>
              <SelectTrigger><SelectValue placeholder={loading ? "Loading…" : "Select a reason"} /></SelectTrigger>
              <SelectContent>
                {reasons.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.label}{r.requires_note ? " *" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">
              Note {noteRequired ? "*" : "(optional)"}
            </Label>
            <Textarea
              rows={2}
              placeholder={noteRequired ? "A note is required for this reason…" : "Any extra context for the audit log…"}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onCancel} disabled={saving}>Cancel</Button>
          <Button
            disabled={!canSave || saving}
            onClick={() => selected && onConfirm(selected.label, note.trim())}
          >
            {saving ? "Saving…" : "Save change"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
