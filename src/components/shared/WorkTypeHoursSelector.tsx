import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TIME_SLOTS } from "@/data/serviceSkills";
import { useWorkTypes } from "@/hooks/useGlobalData";

const PART_TIME_HOURS = ["0.5", "1", "2", "3", "4", "5", "6"];
const FULL_TIME_HOURS = ["6", "7", "8", "9", "10", "11", "12", "13", "14", "15"];

function getHoursForType(workType: string): string[] {
  if (workType === "part_time") return PART_TIME_HOURS;
  if (workType === "full_time") return FULL_TIME_HOURS;
  return [];
}

interface WorkTypeHoursSelectorProps {
  workType: string;
  workHours: string;
  startTime?: string;
  endTime?: string;
  onWorkTypeChange: (v: string) => void;
  onWorkHoursChange: (v: string) => void;
  onStartTimeChange?: (v: string) => void;
  onEndTimeChange?: (v: string) => void;
  showTimePicker?: boolean;
  /** When true: Part Time hides the hours dropdown (start/end time drive duration). Default false (legacy). */
  hideHoursForPartTime?: boolean;
}

export default function WorkTypeHoursSelector({
  workType,
  workHours,
  startTime = "",
  endTime = "",
  onWorkTypeChange,
  onWorkHoursChange,
  onStartTimeChange,
  onEndTimeChange,
  showTimePicker = true,
  hideHoursForPartTime = true,
}: WorkTypeHoursSelectorProps) {
  const { workTypes } = useWorkTypes();
  const isLiveIn = workType === "live_in";
  const isPartTime = workType === "part_time";
  const hoursOptions = getHoursForType(workType);
  const hideHoursDropdown = isLiveIn || (isPartTime && hideHoursForPartTime);

  const handleWorkTypeChange = (v: string) => {
    onWorkTypeChange(v);
    if (v === "live_in") {
      onWorkHoursChange("24");
    } else {
      const newOptions = getHoursForType(v);
      if (!newOptions.includes(workHours)) onWorkHoursChange("");
    }
  };

  // Labels for work types with hour hints
  const getWorkTypeLabel = (wt: { key: string; name: string }) => {
    if (wt.key === "part_time") return `${wt.name} (30 min - 6 hrs)`;
    if (wt.key === "full_time") return `${wt.name} (6-15 hrs)`;
    if (wt.key === "live_in") return `${wt.name} (24 hrs)`;
    return wt.name;
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Work Type *</Label>
          <Select value={workType} onValueChange={handleWorkTypeChange}>
            <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
            <SelectContent>
              {workTypes.map((wt) => (
                <SelectItem key={wt.key} value={wt.key}>{getWorkTypeLabel(wt)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Working Hours *</Label>
          {isLiveIn ? (
            <Input value="24 Hours (Live-in)" disabled className="bg-muted" />
          ) : (
            <Select value={workHours} onValueChange={onWorkHoursChange} disabled={!workType}>
              <SelectTrigger><SelectValue placeholder={workType ? "Select hours" : "Select work type first"} /></SelectTrigger>
              <SelectContent>
                {hoursOptions.map((h) => (
                  <SelectItem key={h} value={h}>
                    {h === "0.5" ? "30 Minutes" : `${h} Hour${parseFloat(h) > 1 ? "s" : ""}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      {showTimePicker && !isLiveIn && workType && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Start Time</Label>
            <Select value={startTime} onValueChange={(v) => onStartTimeChange?.(v)}>
              <SelectTrigger><SelectValue placeholder="From" /></SelectTrigger>
              <SelectContent>
                {TIME_SLOTS.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>End Time</Label>
            <Select value={endTime} onValueChange={(v) => onEndTimeChange?.(v)}>
              <SelectTrigger><SelectValue placeholder="To" /></SelectTrigger>
              <SelectContent>
                {TIME_SLOTS.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}
      {showTimePicker && isLiveIn && (
        <p className="text-xs text-muted-foreground rounded-md bg-muted p-2">24-hour live-in — no specific timing needed</p>
      )}
    </div>
  );
}
