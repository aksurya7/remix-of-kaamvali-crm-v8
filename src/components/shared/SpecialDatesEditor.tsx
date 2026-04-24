import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Trash2, Cake, Heart, Sparkles, Gift, CalendarDays } from "lucide-react";

export interface SpecialDate {
  type: string;
  label?: string | null;
  date: string; // YYYY-MM-DD or MM-DD for recurring
  recurring?: boolean;
  notes?: string | null;
}

interface Props {
  value: SpecialDate[];
  onChange: (next: SpecialDate[]) => void;
}

const PRESETS = [
  { value: "client_birthday", label: "🎂 Client Birthday", icon: Cake, recurring: true },
  { value: "anniversary", label: "💍 Anniversary", icon: Heart, recurring: true },
  { value: "spouse_birthday", label: "🎂 Spouse Birthday", icon: Cake, recurring: true },
  { value: "son_birthday", label: "🎂 Son Birthday", icon: Cake, recurring: true },
  { value: "daughter_birthday", label: "🎂 Daughter Birthday", icon: Cake, recurring: true },
  { value: "parent_birthday", label: "🎂 Parent Birthday", icon: Cake, recurring: true },
  { value: "festival", label: "🪔 Festival Reminder", icon: Sparkles, recurring: true },
  { value: "gift_due", label: "🎁 Gift / Gesture Due", icon: Gift, recurring: false },
  { value: "custom", label: "📅 Custom Date", icon: CalendarDays, recurring: false },
];

export default function SpecialDatesEditor({ value, onChange }: Props) {
  const dates = value || [];

  const add = () => onChange([...dates, { type: "client_birthday", date: "", recurring: true }]);
  const update = (idx: number, patch: Partial<SpecialDate>) =>
    onChange(dates.map((d, i) => (i === idx ? { ...d, ...patch } : d)));
  const remove = (idx: number) => onChange(dates.filter((_, i) => i !== idx));

  return (
    <div className="space-y-3">
      <div className="rounded-md border border-dashed border-primary/30 bg-primary/5 p-3 text-xs text-muted-foreground">
        <p className="font-medium text-foreground mb-1">💝 Relationship CRM</p>
        <p>Add special dates so the team gets timely reminders to call, wish, or send a gesture. Strong relationships → repeat business + referrals.</p>
      </div>

      {dates.length === 0 && (
        <p className="text-xs text-muted-foreground text-center py-3">
          No special dates yet. Add the client's birthday, anniversary, or family birthdays.
        </p>
      )}

      {dates.map((d, idx) => {
        const preset = PRESETS.find((p) => p.value === d.type);
        const isCustom = d.type === "custom";
        return (
          <div key={idx} className="rounded-md border p-3 space-y-2 bg-card">
            <div className="grid gap-2 sm:grid-cols-[1fr_140px_auto]">
              <div className="space-y-1">
                <Label className="text-[10px]">Type</Label>
                <Select value={d.type} onValueChange={(v) => {
                  const p = PRESETS.find((x) => x.value === v);
                  update(idx, { type: v, recurring: p?.recurring ?? d.recurring });
                }}>
                  <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PRESETS.map((p) => (<SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-[10px]">Date</Label>
                <Input
                  type="date"
                  className="h-9 text-xs"
                  value={d.date || ""}
                  onChange={(e) => update(idx, { date: e.target.value })}
                />
              </div>
              <div className="flex items-end">
                <Button size="sm" variant="ghost" className="h-9 w-9 p-0 text-destructive" onClick={() => remove(idx)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            {isCustom && (
              <div className="space-y-1">
                <Label className="text-[10px]">Custom Label</Label>
                <Input
                  className="h-9 text-xs"
                  placeholder="e.g. House warming, child's exam"
                  value={d.label || ""}
                  onChange={(e) => update(idx, { label: e.target.value })}
                />
              </div>
            )}

            <div className="space-y-1">
              <Label className="text-[10px]">Notes (optional)</Label>
              <Textarea
                rows={1}
                className="text-xs min-h-[36px]"
                placeholder="What to say / what to send"
                value={d.notes || ""}
                onChange={(e) => update(idx, { notes: e.target.value })}
              />
            </div>

            <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
              <input
                id={`rec-${idx}`}
                type="checkbox"
                checked={!!d.recurring}
                onChange={(e) => update(idx, { recurring: e.target.checked })}
                className="rounded border-input"
              />
              <label htmlFor={`rec-${idx}`}>Repeats every year</label>
            </div>
          </div>
        );
      })}

      <Button size="sm" variant="outline" onClick={add}>
        <Plus className="mr-1 h-3 w-3" /> Add Date
      </Button>
    </div>
  );
}
