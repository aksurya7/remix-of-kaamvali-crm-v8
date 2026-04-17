import { useState, useEffect, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Badge } from "@/components/ui/badge";
import { CalendarIcon, User, Users, FileText, Globe, Search, Check, ChevronLeft, ChevronRight } from "lucide-react";
import { format, addHours } from "date-fns";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

type EntityType = "client" | "maid" | "contract" | "general";

interface EntityOption {
  id: string;
  label: string;
  sublabel?: string;
}

interface FormState {
  id?: string;
  entity_type: EntityType;
  entity_id: string | null;
  entity_label: string;
  reminder_category: string;
  task_type: string;
  title: string;
  notes: string;
  priority: string;
  reminder_date: Date | null;
  reminder_time: string;
  assigned_to_user_id: string | null;
}

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  editTask?: any;
  clients?: { id: string; client_name: string }[]; // legacy compatibility
  prefillDate?: Date | null;
}

const REMINDER_CATEGORIES = [
  { value: "follow_up", label: "Follow-up" },
  { value: "call", label: "Call" },
  { value: "payment", label: "Payment" },
  { value: "renewal", label: "Renewal" },
  { value: "custom", label: "Custom" },
];

const ENTITY_TYPES: { value: EntityType; label: string; icon: any; desc: string }[] = [
  { value: "client", label: "Client", icon: User, desc: "Reminder linked to a client" },
  { value: "maid", label: "Maid", icon: Users, desc: "Reminder linked to a maid" },
  { value: "contract", label: "Contract", icon: FileText, desc: "Reminder linked to a contract" },
  { value: "general", label: "General", icon: Globe, desc: "No entity link" },
];

function defaultReminderTime() {
  const dt = addHours(new Date(), 1);
  return { date: dt, time: format(dt, "HH:mm") };
}

const buildEmpty = (): FormState => {
  const { date, time } = defaultReminderTime();
  return {
    entity_type: "client",
    entity_id: null,
    entity_label: "",
    reminder_category: "follow_up",
    task_type: "follow_up",
    title: "",
    notes: "",
    priority: "normal",
    reminder_date: date,
    reminder_time: time,
    assigned_to_user_id: null,
  };
};

export default function ManualTaskDialog({ open, onClose, onSaved, editTask, prefillDate }: Props) {
  const { user } = useAuth();
  const [form, setForm] = useState<FormState>(buildEmpty());
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);

  // Search state
  const [searchQuery, setSearchQuery] = useState("");
  const [results, setResults] = useState<EntityOption[]>([]);
  const [searching, setSearching] = useState(false);

  // Team members + current role
  const [teamMembers, setTeamMembers] = useState<any[]>([]);
  const [myRole, setMyRole] = useState<string>("caller");

  // Load profiles + own role
  useEffect(() => {
    if (!open) return;
    (async () => {
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, full_name, email, role, status")
        .eq("status", "active");
      setTeamMembers(profiles || []);
      if (user?.id) {
        const me = (profiles || []).find((p: any) => p.id === user.id);
        setMyRole(me?.role || "caller");
      }
    })();
  }, [open, user?.id]);

  // Reset / hydrate on open
  useEffect(() => {
    if (!open) return;
    if (editTask) {
      const reminderAt = editTask.reminder_at ? new Date(editTask.reminder_at) : addHours(new Date(), 1);
      setForm({
        id: editTask.id,
        entity_type: (editTask.entity_type || (editTask.client_id ? "client" : "general")) as EntityType,
        entity_id: editTask.entity_id || editTask.client_id || null,
        entity_label: editTask.entity_label || "",
        reminder_category: editTask.reminder_category || editTask.task_type || "follow_up",
        task_type: editTask.task_type || "follow_up",
        title: editTask.title || "",
        notes: editTask.notes || "",
        priority: editTask.priority || "normal",
        reminder_date: reminderAt,
        reminder_time: format(reminderAt, "HH:mm"),
        assigned_to_user_id: editTask.assigned_to_user_id || user?.id || null,
      });
      setStep(editTask.entity_id || editTask.client_id ? 3 : 1);
    } else {
      const empty = buildEmpty();
      empty.assigned_to_user_id = user?.id || null;
      if (prefillDate) empty.reminder_date = prefillDate;
      setForm(empty);
      setStep(1);
    }
    setSearchQuery("");
    setResults([]);
  }, [open, editTask, prefillDate, user?.id]);

  // Debounced search per entity_type
  useEffect(() => {
    if (form.entity_type === "general") {
      setResults([]);
      return;
    }
    const q = searchQuery.trim();
    if (q.length < 1) {
      setResults([]);
      return;
    }
    const handle = setTimeout(async () => {
      setSearching(true);
      try {
        if (form.entity_type === "client") {
          const { data } = await supabase
            .from("clients")
            .select("id, client_name, phone, client_id, location")
            .or(`client_name.ilike.%${q}%,phone.ilike.%${q}%,client_id.ilike.%${q}%`)
            .is("deleted_at", null)
            .limit(8);
          setResults((data || []).map((c: any) => ({
            id: c.id,
            label: c.client_name,
            sublabel: `${c.client_id || ""} • ${c.phone}${c.location ? " • " + c.location : ""}`.trim(),
          })));
        } else if (form.entity_type === "maid") {
          const { data } = await supabase
            .from("maids")
            .select("id, name, phone, maid_id, work_area")
            .or(`name.ilike.%${q}%,phone.ilike.%${q}%,maid_id.ilike.%${q}%`)
            .is("deleted_at", null)
            .limit(8);
          setResults((data || []).map((m: any) => ({
            id: m.id,
            label: m.name,
            sublabel: `${m.maid_id || ""} • ${m.phone}${m.work_area ? " • " + m.work_area : ""}`.trim(),
          })));
        } else if (form.entity_type === "contract") {
          // Search contracts by id or join with client name
          const { data: contracts } = await supabase
            .from("contracts")
            .select("id, client_id, status, total_fee, start_date")
            .order("created_at", { ascending: false })
            .limit(50);
          const clientIds = Array.from(new Set((contracts || []).map((c: any) => c.client_id)));
          const { data: clientsData } = clientIds.length
            ? await supabase.from("clients").select("id, client_name").in("id", clientIds)
            : { data: [] as any[] };
          const cm = new Map((clientsData || []).map((c: any) => [c.id, c.client_name]));
          const lower = q.toLowerCase();
          const filtered = (contracts || []).filter((c: any) => {
            const nm = (cm.get(c.client_id) || "").toLowerCase();
            return c.id.toLowerCase().includes(lower) || nm.includes(lower);
          }).slice(0, 8);
          setResults(filtered.map((c: any) => ({
            id: c.id,
            label: cm.get(c.client_id) || "Contract",
            sublabel: `${c.id.slice(0, 8)} • ${c.status || "—"} • ₹${(c.total_fee || 0).toLocaleString()}`,
          })));
        }
      } finally {
        setSearching(false);
      }
    }, 250);
    return () => clearTimeout(handle);
  }, [searchQuery, form.entity_type]);

  // Assignment options based on role
  const assignableMembers = useMemo(() => {
    if (myRole === "admin") return teamMembers;
    if (myRole === "manager" || myRole === "manager_head") {
      return teamMembers.filter((m: any) => m.id === user?.id || m.role === "caller");
    }
    return teamMembers.filter((m: any) => m.id === user?.id);
  }, [teamMembers, myRole, user?.id]);

  const canGoNext = () => {
    if (step === 1) return !!form.entity_type;
    if (step === 2) {
      if (form.entity_type === "general") return true;
      return !!form.entity_id;
    }
    if (step === 3) return form.title.trim().length > 0;
    if (step === 4) return !!form.reminder_date && !!form.reminder_time;
    return true;
  };

  const goNext = () => {
    // Skip step 2 if general
    if (step === 1 && form.entity_type === "general") {
      setStep(3);
      return;
    }
    setStep((s) => Math.min(5, s + 1));
  };
  const goBack = () => {
    if (step === 3 && form.entity_type === "general") {
      setStep(1);
      return;
    }
    setStep((s) => Math.max(1, s - 1));
  };

  const handleSave = async () => {
    // Validation
    if (form.entity_type !== "general" && !form.entity_id) {
      toast.error("Please select a " + form.entity_type);
      setStep(2);
      return;
    }
    if (!form.title.trim()) {
      toast.error("Title is required");
      setStep(3);
      return;
    }
    if (!form.reminder_date || !form.reminder_time) {
      toast.error("Date and time are required");
      setStep(4);
      return;
    }

    setSaving(true);
    const [h, m] = form.reminder_time.split(":").map(Number);
    const dt = new Date(form.reminder_date);
    dt.setHours(h || 0, m || 0, 0, 0);

    const payload: any = {
      entity_type: form.entity_type,
      entity_id: form.entity_type === "general" ? null : form.entity_id,
      // Keep client_id mirrored for backward compat with existing UI/queries
      client_id: form.entity_type === "client" ? form.entity_id : null,
      reminder_category: form.reminder_category,
      task_type: form.reminder_category, // mirror so legacy filters keep working
      title: form.title.trim(),
      notes: form.notes.trim() || null,
      priority: form.priority,
      due_date: format(dt, "yyyy-MM-dd"),
      reminder_at: dt.toISOString(),
      reminder_option: "custom",
      assigned_to_user_id: form.assigned_to_user_id,
      reminder_sent: false,
    };

    let error;
    if (form.id) {
      ({ error } = await supabase.from("manual_tasks").update(payload).eq("id", form.id));
    } else {
      ({ error } = await supabase.from("manual_tasks").insert(payload));
    }
    setSaving(false);

    if (error) {
      toast.error(error.message || "Failed to save reminder");
      return;
    }
    toast.success(form.id ? "Reminder updated" : "Reminder created");
    onSaved();
    onClose();
  };

  const stepTitle = ["What is this for?", "Select entity", "Task details", "Date & time", "Assign to"][step - 1];

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md p-0 gap-0">
        <DialogHeader className="px-5 pt-5 pb-3 border-b border-border">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-base">{form.id ? "Edit Reminder" : "New Reminder"}</DialogTitle>
            <Badge variant="secondary" className="text-[10px]">Step {step} of 5</Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-1">{stepTitle}</p>
          <div className="flex gap-1 mt-2">
            {[1, 2, 3, 4, 5].map((s) => (
              <div
                key={s}
                className={cn(
                  "h-1 flex-1 rounded-full transition-colors",
                  s <= step ? "bg-primary" : "bg-muted"
                )}
              />
            ))}
          </div>
        </DialogHeader>

        <div className="px-5 py-4 min-h-[280px]">
          {/* STEP 1: Entity type */}
          {step === 1 && (
            <div className="grid grid-cols-2 gap-2">
              {ENTITY_TYPES.map((t) => {
                const Icon = t.icon;
                const active = form.entity_type === t.value;
                return (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => setForm({ ...form, entity_type: t.value, entity_id: null, entity_label: "" })}
                    className={cn(
                      "rounded-lg border p-3 text-left transition-all",
                      active ? "border-primary bg-primary/10 ring-2 ring-primary/30" : "border-border hover:border-primary/50"
                    )}
                  >
                    <Icon className={cn("h-5 w-5 mb-1.5", active ? "text-primary" : "text-muted-foreground")} />
                    <div className="text-sm font-medium text-foreground">{t.label}</div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">{t.desc}</div>
                  </button>
                );
              })}
            </div>
          )}

          {/* STEP 2: Entity search */}
          {step === 2 && form.entity_type !== "general" && (
            <div className="space-y-2">
              <Label className="text-xs">Search {form.entity_type} by name, phone or ID</Label>
              <div className="rounded-lg border border-border overflow-hidden">
                <Command shouldFilter={false}>
                  <CommandInput
                    placeholder={`Type to search ${form.entity_type}s...`}
                    value={searchQuery}
                    onValueChange={setSearchQuery}
                  />
                  <CommandList className="max-h-[220px]">
                    {searching && <div className="px-3 py-4 text-xs text-muted-foreground text-center">Searching...</div>}
                    {!searching && searchQuery && results.length === 0 && (
                      <CommandEmpty>No {form.entity_type}s found.</CommandEmpty>
                    )}
                    {!searching && !searchQuery && (
                      <div className="px-3 py-6 text-xs text-muted-foreground text-center flex flex-col items-center gap-1">
                        <Search className="h-4 w-4" />
                        Start typing to search
                      </div>
                    )}
                    {results.length > 0 && (
                      <CommandGroup>
                        {results.map((r) => {
                          const selected = form.entity_id === r.id;
                          return (
                            <CommandItem
                              key={r.id}
                              value={r.id}
                              onSelect={() => setForm({ ...form, entity_id: r.id, entity_label: r.label })}
                              className="flex items-start gap-2"
                            >
                              <Check className={cn("h-3.5 w-3.5 mt-0.5", selected ? "opacity-100 text-primary" : "opacity-0")} />
                              <div className="flex-1 min-w-0">
                                <div className="text-sm font-medium truncate">{r.label}</div>
                                {r.sublabel && <div className="text-[10px] text-muted-foreground truncate">{r.sublabel}</div>}
                              </div>
                            </CommandItem>
                          );
                        })}
                      </CommandGroup>
                    )}
                  </CommandList>
                </Command>
              </div>
              {form.entity_label && (
                <div className="rounded-md bg-primary/10 border border-primary/30 px-3 py-2 text-xs">
                  Selected: <span className="font-semibold text-foreground">{form.entity_label}</span>
                </div>
              )}
            </div>
          )}

          {/* STEP 3: Title + category + notes */}
          {step === 3 && (
            <div className="space-y-3">
              <div>
                <Label className="text-xs">Title *</Label>
                <Input
                  autoFocus
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Call client to confirm trial"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Category</Label>
                  <Select value={form.reminder_category} onValueChange={(v) => setForm({ ...form, reminder_category: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {REMINDER_CATEGORIES.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Priority</Label>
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
                <Label className="text-xs">Notes</Label>
                <Textarea
                  rows={3}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Optional context..."
                />
              </div>
            </div>
          )}

          {/* STEP 4: Date + time */}
          {step === 4 && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Date *</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !form.reminder_date && "text-muted-foreground")}>
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {form.reminder_date ? format(form.reminder_date, "dd MMM yyyy") : "Pick date"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={form.reminder_date || undefined}
                        onSelect={(d) => setForm({ ...form, reminder_date: d || null })}
                        className="p-3 pointer-events-auto"
                      />
                    </PopoverContent>
                  </Popover>
                </div>
                <div>
                  <Label className="text-xs">Time *</Label>
                  <Input
                    type="time"
                    value={form.reminder_time}
                    onChange={(e) => setForm({ ...form, reminder_time: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <Label className="text-xs text-muted-foreground">Quick set</Label>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {[
                    { label: "+1 hour", fn: () => addHours(new Date(), 1) },
                    { label: "+3 hours", fn: () => addHours(new Date(), 3) },
                    { label: "Tomorrow 9 AM", fn: () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); return d; } },
                    { label: "Tomorrow 6 PM", fn: () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(18, 0, 0, 0); return d; } },
                  ].map((q) => (
                    <Button
                      key={q.label}
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 text-[11px]"
                      onClick={() => {
                        const dt = q.fn();
                        setForm({ ...form, reminder_date: dt, reminder_time: format(dt, "HH:mm") });
                      }}
                    >
                      {q.label}
                    </Button>
                  ))}
                </div>
              </div>

              {form.reminder_date && (
                <div className="rounded-md bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                  Will trigger:{" "}
                  <span className="font-medium text-foreground">
                    {format(form.reminder_date, "dd MMM yyyy")} at {form.reminder_time}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* STEP 5: Assign to */}
          {step === 5 && (
            <div className="space-y-3">
              <div>
                <Label className="text-xs">Assign to</Label>
                <Select
                  value={form.assigned_to_user_id || ""}
                  onValueChange={(v) => setForm({ ...form, assigned_to_user_id: v })}
                >
                  <SelectTrigger><SelectValue placeholder="Choose..." /></SelectTrigger>
                  <SelectContent>
                    {assignableMembers.map((m: any) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.id === user?.id ? "Myself" : (m.full_name || m.email)} {m.role && <span className="text-[10px] text-muted-foreground">· {m.role}</span>}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[10px] text-muted-foreground mt-1">
                  {myRole === "admin" && "Admins can assign to anyone."}
                  {(myRole === "manager" || myRole === "manager_head") && "Managers can assign to themselves or callers."}
                  {myRole === "caller" && "Callers can only assign to themselves."}
                </p>
              </div>

              {/* Summary */}
              <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1.5 text-xs">
                <div className="font-semibold text-foreground text-sm mb-1">Review</div>
                <div className="flex justify-between"><span className="text-muted-foreground">Type</span><span className="font-medium capitalize">{form.entity_type}</span></div>
                {form.entity_label && <div className="flex justify-between"><span className="text-muted-foreground">Entity</span><span className="font-medium truncate max-w-[200px]">{form.entity_label}</span></div>}
                <div className="flex justify-between"><span className="text-muted-foreground">Title</span><span className="font-medium truncate max-w-[200px]">{form.title}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">When</span><span className="font-medium">{form.reminder_date && format(form.reminder_date, "dd MMM")} at {form.reminder_time}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Priority</span><span className="font-medium capitalize">{form.priority}</span></div>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="px-5 py-3 border-t border-border flex !justify-between">
          <Button variant="ghost" size="sm" onClick={step === 1 ? onClose : goBack}>
            <ChevronLeft className="h-4 w-4 mr-1" /> {step === 1 ? "Cancel" : "Back"}
          </Button>
          {step < 5 ? (
            <Button size="sm" onClick={goNext} disabled={!canGoNext()}>
              Next <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          ) : (
            <Button size="sm" onClick={handleSave} disabled={saving}>
              {saving ? "Saving..." : form.id ? "Update Reminder" : "Create Reminder"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
