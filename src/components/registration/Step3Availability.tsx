import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface Props {
  data: Record<string, any>;
  onChange: (key: string, value: any) => void;
}

export default function Step3Availability({ data, onChange }: Props) {
  const availableNow = data.available_now ?? true;
  const alreadyWorking = data.already_working ?? false;
  const negotiable = data.salary_negotiable ?? true;

  return (
    <div className="space-y-3">
      {/* Availability */}
      <div className="rounded-lg border border-border bg-card p-3 space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">Availability</p>

        <div className="flex items-center justify-between rounded-md border border-border bg-muted/30 px-3 py-2">
          <div>
            <Label className="text-xs">Available Now?</Label>
            <p className="text-[10px] text-muted-foreground">Can start immediately</p>
          </div>
          <Switch checked={availableNow} onCheckedChange={(v) => { onChange("available_now", v); if (v) onChange("available_from", null); }} />
        </div>

        {!availableNow && (
          <div className="space-y-1.5">
            <Label className="text-xs">Available From *</Label>
            <Input type="date" value={data.available_from || ""} onChange={(e) => onChange("available_from", e.target.value)} />
          </div>
        )}

        <div className="space-y-1.5">
          <Label className="text-xs">Joining Urgency</Label>
          <Select value={data.joining_urgency || ""} onValueChange={(v) => onChange("joining_urgency", v)}>
            <SelectTrigger><SelectValue placeholder="How urgent is joining?" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="immediate">🔥 Immediate (today/tomorrow)</SelectItem>
              <SelectItem value="this_week">⚡ This Week</SelectItem>
              <SelectItem value="this_month">📅 This Month</SelectItem>
              <SelectItem value="flexible">🌿 Flexible</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Current employment */}
      <div className="rounded-lg border border-border bg-card p-3 space-y-3">
        <div className="flex items-center justify-between rounded-md border border-border bg-muted/30 px-3 py-2">
          <div>
            <Label className="text-xs">Already Working Somewhere?</Label>
            <p className="text-[10px] text-muted-foreground">Currently employed at another house</p>
          </div>
          <Switch checked={alreadyWorking} onCheckedChange={(v) => { onChange("already_working", v); if (!v) onChange("current_salary", null); }} />
        </div>

        {alreadyWorking && (
          <div className="space-y-1.5">
            <Label className="text-xs">Current Salary (₹) <span className="text-muted-foreground">— optional</span></Label>
            <Input type="number" placeholder="e.g. 8000" value={data.current_salary || ""} onChange={(e) => onChange("current_salary", e.target.value ? parseInt(e.target.value) : null)} />
          </div>
        )}
      </div>

      {/* Salary negotiable */}
      <div className="flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2">
        <div>
          <Label className="text-xs">Salary Negotiable?</Label>
          <p className="text-[10px] text-muted-foreground">Open to discussion on expected range</p>
        </div>
        <Switch checked={negotiable} onCheckedChange={(v) => onChange("salary_negotiable", v)} />
      </div>

      <p className="text-[11px] text-muted-foreground italic">All optional — skip if unknown.</p>
    </div>
  );
}
