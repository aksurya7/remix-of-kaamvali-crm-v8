// Unified Availability update dialog — replaces the 5 inline rows.
// One guided form, one atomic save, optional follow-up reminder task.

import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { CalendarIcon, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { useEditReasons } from "@/hooks/useEditReasons";
import { supabase } from "@/integrations/supabase/client";
import { buildDiff, saveEntityChanges } from "@/lib/edit/editEngine";
import { toast } from "sonner";

export const AVAILABILITY_STATES = [
  { value: "available_now",  label: "✅ Available Now",       needsDate: false },
  { value: "future",         label: "📅 Future (specific date)", needsDate: true },
  { value: "on_job",         label: "💼 Currently On Job",    needsDate: true },
  { value: "notice_period",  label: "⏳ Notice Period",        needsDate: true },
  { value: "gaav",           label: "🏡 Gaav Gayi",            needsDate: true },
  { value: "unreachable",    label: "📵 Unreachable",          needsDate: false },
  { value: "not_interested", label: "🚫 Not Interested",       needsDate: false },
];

const FOLLOWUP_DEFAULT_ON = new Set(["future", "on_job", "notice_period", "gaav", "unreachable"]);

interface Props {
  open: boolean;
  onClose: () => void;
  maidId: string;
  maidName: string;
  current: {
    availability_state?: string | null;
    available_from?: string | null;
    availability_reason_id?: string | null;
    availability_note?: string | null;
    next_followup_date?: string | null;
  };
  onSaved: (next: Record<string, any>) => void;
}

export default function AvailabilityLifecycleDialog({ open, onClose, maidId, maidName, current, onSaved }: Props) {
  const { reasons } = useEditReasons("availability" as any);
  const { reasons: editReasons } = useEditReasons("maid");

  const [state, setState] = useState<string>(current.availability_state || "available_now");
  const [fromDate, setFromDate] = useState<Date | undefined>(current.available_from ? new Date(current.available_from) : undefined);
  const [reasonId, setReasonId] = useState<string>(current.availability_reason_id || "");
  const [note, setNote] = useState<string>(current.availability_note || "");
  const [createFollowup, setCreateFollowup] = useState<boolean>(true);
  const [followupAt, setFollowupAt] = useState<Date | undefined>();
  const [editReason, setEditReason] = useState<string>("");
  const [saving, setSaving] = useState(false);

  // Reset when reopened
  useEffect(() => {
    if (!open) return;
    const s = current.availability_state || "available_now";
    setState(s);
    setFromDate(current.available_from ? new Date(current.available_from) : undefined);
    setReasonId(current.availability_reason_id || "");
    setNote(current.availability_note || "");
    setCreateFollowup(FOLLOWUP_DEFAULT_ON.has(s));
    setFollowupAt(current.next_followup_date ? new Date(`${current.next_followup_date}T10:00`) : undefined);
    setEditReason("");
  }, [open, current]);

  const def = AVAILABILITY_STATES.find((x) => x.value === state);
  const needsDate = !!def?.needsDate;

  // Auto-suggest follow-up date when state/fromDate changes
  useEffect(() => {
    if (!open) return;
    setCreateFollowup(FOLLOWUP_DEFAULT_ON.has(state));
    if (!followupAt) {
      const base = (() => {
        if (fromDate && needsDate) {
          const offset = state === "future" ? -3 : state === "on_job" ? -5 : state === "notice_period" ? -1 : state === "gaav" ? -2 : 0;
          const d = new Date(fromDate); d.setDate(d.getDate() + offset); d.setHours(10, 0, 0, 0);
          return d;
        }
        if (state === "unreachable") { const d = new Date(); d.setDate(d.getDate() + 2); d.setHours(10, 0, 0, 0); return d; }
        if (state === "not_interested") { const d = new Date(); d.setDate(d.getDate() + 30); d.setHours(10, 0, 0, 0); return d; }
        return undefined;
      })();
      if (base) setFollowupAt(base);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, fromDate]);

  const errors = useMemo(() => {
    const e: Record<string, string> = {};
    if (needsDate && !fromDate) e.fromDate = "Pick the Available-From date";
    if (needsDate && !reasonId) e.reasonId = "Pick an availability reason";
    if (createFollowup && !followupAt) e.followupAt = "Pick a follow-up date/time";
    if (!editReason) e.editReason = "Pick a reason for this change";
    return e;
  }, [needsDate, fromDate, reasonId, createFollowup, followupAt, editReason]);

  const canSave = Object.keys(errors).length === 0;

  const handleSave = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      const next = {
        availability_state: state,
        available_from: needsDate && fromDate ? format(fromDate, "yyyy-MM-dd") : null,
        availability_reason_id: needsDate ? reasonId : null,
        availability_note: note?.trim() || null,
        next_followup_date: followupAt ? format(followupAt, "yyyy-MM-dd") : null,
      };
      const orig = {
        availability_state: current.availability_state ?? null,
        available_from: current.available_from ?? null,
        availability_reason_id: current.availability_reason_id ?? null,
        availability_note: current.availability_note ?? null,
        next_followup_date: current.next_followup_date ?? null,
      };
      const fields = Object.keys(next);
      const diff = buildDiff(orig as any, next as any, fields);

      if (diff.length > 0) {
        const res = await saveEntityChanges(
          { entity: "maid", recordId: maidId, sectionKey: "availability", reason: editReason, changedBy: "Admin" },
          diff
        );
        if (!res.ok) {
          toast.error(res.error || "Failed to save availability");
          setSaving(false);
          return;
        }
      }

      if (createFollowup && followupAt) {
        const stateLabel = def?.label.replace(/^[^a-zA-Z]+/, "") || state;
        const { error: taskErr } = await supabase.from("manual_tasks").insert({
          task_type: "availability_followup",
          reminder_category: "follow_up",
          title: `Follow up with ${maidName} — ${stateLabel}`,
          notes: note?.trim() || null,
          due_date: format(followupAt, "yyyy-MM-dd"),
          reminder_at: followupAt.toISOString(),
          priority: "normal",
          status: "open",
          entity_type: "maid",
          entity_id: maidId,
        } as any);
        if (taskErr) {
          toast.warning("Availability saved, but follow-up reminder failed: " + taskErr.message);
        }
      }

      onSaved(next);
      toast.success("Availability updated");
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o && !saving) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Update Availability</DialogTitle>
          <DialogDescription>One step — sets state, date, reason and an optional reminder.</DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {/* State */}
          <div className="space-y-1.5">
            <Label className="text-xs">Availability State *</Label>
            <Select value={state} onValueChange={setState} disabled={saving}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {AVAILABILITY_STATES.map((s) => (
                  <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {needsDate && (
            <div className="grid grid-cols-2 gap-3 rounded-md border border-dashed p-3 bg-muted/30">
              <div className="space-y-1.5">
                <Label className="text-xs">Available From *</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className={cn("w-full justify-start text-left font-normal h-9", !fromDate && "text-muted-foreground")}>
                      <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                      {fromDate ? format(fromDate, "dd MMM yyyy") : "Pick date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar mode="single" selected={fromDate} onSelect={setFromDate} initialFocus className="p-3 pointer-events-auto" />
                  </PopoverContent>
                </Popover>
                {errors.fromDate && <p className="text-[10px] text-destructive">{errors.fromDate}</p>}
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Reason *</Label>
                <Select value={reasonId} onValueChange={setReasonId} disabled={saving}>
                  <SelectTrigger className="h-9"><SelectValue placeholder="Pick reason" /></SelectTrigger>
                  <SelectContent>
                    {reasons.map((r) => <SelectItem key={r.id} value={r.id}>{r.label}</SelectItem>)}
                  </SelectContent>
                </Select>
                {errors.reasonId && <p className="text-[10px] text-destructive">{errors.reasonId}</p>}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label className="text-xs">Note (optional)</Label>
            <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. said she'll call back after Diwali" />
          </div>

          {/* Follow-up */}
          <div className="rounded-md border p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <Label className="text-xs font-semibold">Create caller reminder</Label>
                <p className="text-[10px] text-muted-foreground">Adds a task to the Reminders/Tasks page.</p>
              </div>
              <Switch checked={createFollowup} onCheckedChange={setCreateFollowup} disabled={saving} />
            </div>
            {createFollowup && (
              <div className="grid grid-cols-2 gap-2">
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className={cn("justify-start text-left font-normal h-9", !followupAt && "text-muted-foreground")}>
                      <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                      {followupAt ? format(followupAt, "dd MMM yyyy") : "Pick date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={followupAt}
                      onSelect={(d) => {
                        if (!d) return;
                        const merged = new Date(d);
                        const ref = followupAt ?? new Date();
                        merged.setHours(ref.getHours(), ref.getMinutes(), 0, 0);
                        setFollowupAt(merged);
                      }}
                      initialFocus
                      className="p-3 pointer-events-auto"
                    />
                  </PopoverContent>
                </Popover>
                <Input
                  type="time"
                  className="h-9"
                  value={followupAt ? format(followupAt, "HH:mm") : "10:00"}
                  onChange={(e) => {
                    const [h, m] = e.target.value.split(":").map(Number);
                    const d = followupAt ? new Date(followupAt) : new Date();
                    d.setHours(h || 0, m || 0, 0, 0);
                    setFollowupAt(d);
                  }}
                />
                {errors.followupAt && <p className="text-[10px] text-destructive col-span-2">{errors.followupAt}</p>}
              </div>
            )}
          </div>

          {/* Audit reason */}
          <div className="space-y-1.5">
            <Label className="text-xs">Reason for change (audit) *</Label>
            <Select value={editReason} onValueChange={setEditReason} disabled={saving}>
              <SelectTrigger><SelectValue placeholder="Pick from edit reasons" /></SelectTrigger>
              <SelectContent>
                {editReasons.map((r) => <SelectItem key={r.id} value={r.label}>{r.label}</SelectItem>)}
              </SelectContent>
            </Select>
            {errors.editReason && <p className="text-[10px] text-destructive">{errors.editReason}</p>}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={handleSave} disabled={!canSave || saving}>
            {saving && <Loader2 className="mr-2 h-3 w-3 animate-spin" />}
            Save All
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
