import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";

const TIME_SLOTS = [
  "5:00 AM", "5:30 AM", "6:00 AM", "6:30 AM",
  "7:00 AM", "7:30 AM", "8:00 AM", "8:30 AM",
  "9:00 AM", "9:30 AM", "10:00 AM", "10:30 AM",
  "11:00 AM", "11:30 AM", "12:00 PM", "12:30 PM",
  "1:00 PM", "1:30 PM", "2:00 PM", "2:30 PM",
  "3:00 PM", "3:30 PM", "4:00 PM", "4:30 PM",
  "5:00 PM", "5:30 PM", "6:00 PM", "6:30 PM",
  "7:00 PM", "7:30 PM", "8:00 PM", "8:30 PM",
  "9:00 PM", "9:30 PM", "10:00 PM", "10:30 PM",
  "11:00 PM",
];

interface Props {
  value: string; // stored as "9:00 AM - 6:00 PM"
  onChange: (value: string) => void;
}

export default function TimingSelector({ value, onChange }: Props) {
  const parts = (value || "").split(" - ");
  const from = parts[0] || "";
  const to = parts[1] || "";

  const update = (fromVal: string, toVal: string) => {
    if (fromVal && toVal) onChange(`${fromVal} - ${toVal}`);
    else if (fromVal) onChange(fromVal);
    else onChange("");
  };

  return (
    <div className="space-y-1.5">
      <Label className="text-xs">Timing (From - To)</Label>
      <div className="flex items-center gap-2">
        <Select value={from} onValueChange={(v) => update(v, to)}>
          <SelectTrigger className="h-8 text-xs flex-1">
            <SelectValue placeholder="From" />
          </SelectTrigger>
          <SelectContent>
            {TIME_SLOTS.map((t) => (
              <SelectItem key={t} value={t}>{t}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-xs text-muted-foreground">to</span>
        <Select value={to} onValueChange={(v) => update(from, v)}>
          <SelectTrigger className="h-8 text-xs flex-1">
            <SelectValue placeholder="To" />
          </SelectTrigger>
          <SelectContent>
            {TIME_SLOTS.map((t) => (
              <SelectItem key={t} value={t}>{t}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
