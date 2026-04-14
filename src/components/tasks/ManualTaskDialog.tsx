import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { CalendarIcon, Bell } from "lucide-react";
import { format, addMinutes, addHours, addDays, setHours, setMinutes } from "date-fns";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface ManualTask {
  id?: string;
  client_id: string;
  task_type: string;
  title: string;
  notes: string;
  priority: string;
  due_date: Date | null;
  reminder_option: string;
  reminder_at: Date | null;
}

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  editTask?: any;
  clients: { id: string; client_name: string }[];
  prefillDate?: Date | null;
}

const TASK_TYPES = [
  { value: "follow_up", label: "Follow-up" },
  { value: "call", label: "Call" },
  { value: "payment", label: "Payment" },
  { value: "custom", label: "Custom" },
];

const REMINDER_OPTIONS = [
  { value: "none", label: "No reminder" },
  { value: "at_due", label: "At due time" },
  { value: "30_min_before", label: "30 mins before" },
  { value: "1_hour_before", label: "1 hour before" },
  { value: "tomorrow_morning", label: "Tomorrow 9 AM" },
  { value: "custom", label: "Custom date/time" },
];

const EMPTY: ManualTask = { client_id: "", task_type: "follow_up", title: "", notes: "", priority: "normal", due_date: null, reminder_option: "none", reminder_at: null };

function computeReminderAt(option: string, dueDate: Date | null): Date | null {
  if (!dueDate || option === "none") return null;
  const due = new Date(dueDate);
  due.setHours(9, 0, 0, 0); // default due time = 9 AM
  switch (option) {
    case "at_due": return due;
    case "30_min_before": return addMinutes(due, -30);
    case "1_hour_before": return addHours(due, -1);
    case "tomorrow_morning": return setMinutes(setHours(addDays(new Date(), 1), 9), 0);
    default: return null;
  }
}

export default function ManualTaskDialog({ open, onClose, onSaved, editTask, clients, prefillDate }: Props) {
  const [form, setForm] = useState<ManualTask>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [customReminderDate, setCustomReminderDate] = useState<Date | null>(null);
  const [customReminderTime, setCustomReminderTime] = useState("09:00");

  useEffect(() => {
    if (editTask) {
      setForm({
        id: editTask.id,
        client_id: editTask.client_id,
        task_type: editTask.task_type,
        title: editTask.title || "",
        notes: editTask.notes || "",
        priority: editTask.priority,
        due_date: editTask.due_date ? new Date(editTask.due_date) : null,
        reminder_option: editTask.reminder_option || "none",
        reminder_at: editTask.reminder_at ? new Date(editTask.reminder_at) : null,
      });
      if (editTask.reminder_option === "custom" && editTask.reminder_at) {
        const r = new Date(editTask.reminder_at);
        setCustomReminderDate(r);
        setCustomReminderTime(format(r, "HH:mm"));
      }
    } else {
      setForm({ ...EMPTY, due_date: prefillDate || null });
      setCustomReminderDate(null);
      setCustomReminderTime("09:00");
    }
  }, [editTask, open, prefillDate]);

  const handleSave = async () => {
    if (!form.client_id) { toast.error("Select a client"); return; }
    if (!form.title.trim()) { toast.error("Title is required"); return; }
    setSaving(true);

    let reminderAt: string | null = null;
    if (form.reminder_option === "custom" && customReminderDate) {
      const [h, m] = customReminderTime.split(":").map(Number);
      const dt = new Date(customReminderDate);
      dt.setHours(h, m, 0, 0);
      reminderAt = dt.toISOString();
    } else {
      const computed = computeReminderAt(form.reminder_option, form.due_date);
      reminderAt = computed ? computed.toISOString() : null;
    }

    const payload: any = {
      client_id: form.client_id,
      task_type: form.task_type,
      title: form.title.trim(),
      notes: form.notes.trim() || null,
      priority: form.priority,
      due_date: form.due_date ? format(form.due_date, "yyyy-MM-dd") : null,
      reminder_option: form.reminder_option !== "none" ? form.reminder_option : null,
      reminder_at: reminderAt,
    };

    let error;
    if (form.id) {
      ({ error } = await supabase.from("manual_tasks").update(payload).eq("id", form.id));
    } else {
      ({ error } = await supabase.from("manual_tasks").insert(payload));
    }

    setSaving(false);
    if (error) { toast.error("Failed to save task"); return; }
    toast.success(form.id ? "Task updated" : "Task created");
    onSaved();
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{form.id ? "Edit Task" : "Add Task"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div>
            <Label>Client *</Label>
            <Select value={form.client_id} onValueChange={(v) => setForm({ ...form, client_id: v })}>
              <SelectTrigger><SelectValue placeholder="Select client" /></SelectTrigger>
              <SelectContent className="max-h-60">
                {clients.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.client_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Title *</Label>
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Call client for update" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Task Type</Label>
              <Select value={form.task_type} onValueChange={(v) => setForm({ ...form, task_type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TASK_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Priority</Label>
              <Select value={form.priority} onValueChange={(v) => setForm({ ...form, priority: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="urgent">Urgent</SelectItem>
                  <SelectItem value="normal">Normal</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label>Due Date</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !form.due_date && "text-muted-foreground")}>
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {form.due_date ? format(form.due_date, "PPP") : "Pick a date"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar mode="single" selected={form.due_date || undefined} onSelect={(d) => setForm({ ...form, due_date: d || null })} className="p-3 pointer-events-auto" />
              </PopoverContent>
            </Popover>
          </div>

          {/* Reminder */}
          <div>
            <Label className="flex items-center gap-1"><Bell className="h-3.5 w-3.5" /> Reminder</Label>
            <Select value={form.reminder_option} onValueChange={(v) => setForm({ ...form, reminder_option: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {REMINDER_OPTIONS.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {form.reminder_option === "custom" && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Reminder Date</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className={cn("w-full justify-start text-left font-normal text-xs", !customReminderDate && "text-muted-foreground")}>
                      <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                      {customReminderDate ? format(customReminderDate, "dd MMM") : "Date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar mode="single" selected={customReminderDate || undefined} onSelect={(d) => setCustomReminderDate(d || null)} className="p-3 pointer-events-auto" />
                  </PopoverContent>
                </Popover>
              </div>
              <div>
                <Label>Time</Label>
                <Input type="time" value={customReminderTime} onChange={(e) => setCustomReminderTime(e.target.value)} />
              </div>
            </div>
          )}

          <div>
            <Label>Notes</Label>
            <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} placeholder="Additional details..." />
          </div>
        </div>

        {/* Quick Reminders */}
        {form.due_date && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            <span className="text-[10px] text-muted-foreground">Quick:</span>
            {[
              { label: "1 hour", opt: "1_hour_before" },
              { label: "30 min", opt: "30_min_before" },
              { label: "Tomorrow AM", opt: "tomorrow_morning" },
            ].map((q) => (
              <Button
                key={q.opt}
                variant={form.reminder_option === q.opt ? "default" : "outline"}
                size="sm"
                className="h-6 text-[10px] px-2"
                onClick={() => setForm({ ...form, reminder_option: q.opt })}
              >
                {q.label}
              </Button>
            ))}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving}>{saving ? "Saving..." : form.id ? "Update" : "Create"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
