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
    } else if (v === "part_time" && hideHoursForPartTime) {
      // PT: hours derived from start/end times — clear stale value
      onWorkHoursChange("");
    } else {
      const newOptions = getHoursForType(v);
      if (!newOptions.includes(workHours)) onWorkHoursChange("");
    }
  };

  // Auto-calc PT duration from start/end times (when both set)
  const computePartTimeHours = (s: string, e: string): string => {
    const parse = (t: string) => {
      const m = t.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
      if (!m) return null;
      let h = parseInt(m[1]);
      const min = parseInt(m[2]);
      const ap = (m[3] || "").toUpperCase();
      if (ap === "PM" && h < 12) h += 12;
      if (ap === "AM" && h === 12) h = 0;
      return h * 60 + min;
    };
    const s1 = parse(s); const e1 = parse(e);
    if (s1 == null || e1 == null) return "";
    let diff = e1 - s1;
    if (diff <= 0) diff += 24 * 60;
    const hrs = diff / 60;
    return hrs % 1 === 0 ? String(hrs) : hrs.toFixed(1);
  };

  const handleStart = (v: string) => {
    onStartTimeChange?.(v);
    if (isPartTime && hideHoursForPartTime && endTime) {
      const h = computePartTimeHours(v, endTime);
      if (h) onWorkHoursChange(h);
    }
  };
  const handleEnd = (v: string) => {
    onEndTimeChange?.(v);
    if (isPartTime && hideHoursForPartTime && startTime) {
      const h = computePartTimeHours(startTime, v);
      if (h) onWorkHoursChange(h);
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
          ) : isPartTime && hideHoursForPartTime ? (
            <Input
              value={workHours ? `${workHours} Hour${parseFloat(workHours) !== 1 ? "s" : ""} (auto from times)` : "Set start & end time below"}
              disabled
              className="bg-muted"
            />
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
          <Label>Working Hours *</Label>
          {isLiveIn ? (
            <Input value="24 Hours (Live-in)" disabled className="bg-muted" />
          ) : isPartTime && hideHoursForPartTime ? (
            <Input
              value={workHours ? `${workHours} Hour${parseFloat(workHours) !== 1 ? "s" : ""} (auto from times)` : "Set start & end time below"}
              disabled
              className="bg-muted"
            />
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
            <Label>Start Time{isPartTime && hideHoursForPartTime ? " *" : ""}</Label>
            <Select value={startTime} onValueChange={handleStart}>
              <SelectTrigger><SelectValue placeholder="From" /></SelectTrigger>
              <SelectContent>
                {TIME_SLOTS.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>End Time{isPartTime && hideHoursForPartTime ? " *" : ""}</Label>
            <Select value={endTime} onValueChange={handleEnd}>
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
