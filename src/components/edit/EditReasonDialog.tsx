// PHASE EDIT.1 — Mandatory reason capture before commit (pilot)

import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { EDIT_REASON_PRESETS } from "@/lib/edit/sectionFieldConfigs";
import type { FieldChange } from "@/lib/edit/editEngine";

interface Props {
  open: boolean;
  changes: FieldChange[];
  fieldLabelMap: Record<string, string>;
  saving?: boolean;
  onCancel: () => void;
  onConfirm: (reason: string, note: string) => void;
}

export default function EditReasonDialog({
  open, changes, fieldLabelMap, saving, onCancel, onConfirm,
}: Props) {
  const [reason, setReason] = useState(EDIT_REASON_PRESETS[0]);
  const [note, setNote] = useState("");

  const canSave = !!reason && (reason !== "Other" || note.trim().length > 0);

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onCancel(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Reason for changes</DialogTitle>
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
            <Select value={reason} onValueChange={setReason}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {EDIT_REASON_PRESETS.map((r) => (
                  <SelectItem key={r} value={r}>{r}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">
              Note {reason === "Other" ? "*" : "(optional)"}
            </Label>
            <Textarea
              rows={2}
              placeholder="Any extra context for the audit log…"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onCancel} disabled={saving}>Cancel</Button>
          <Button disabled={!canSave || saving} onClick={() => onConfirm(reason, note.trim())}>
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
