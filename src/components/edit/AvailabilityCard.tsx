// Read-only summary of availability + single "Update" button → guided dialog.
// Replaces the 5-field inline grid that confused users with multiple save buttons.

import { useState } from "react";
import { format } from "date-fns";
import { Calendar, Pencil, Clock } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useEditReasons } from "@/hooks/useEditReasons";
import AvailabilityLifecycleDialog, { AVAILABILITY_STATES } from "./AvailabilityLifecycleDialog";

interface Props {
  maidId: string;
  maidName: string;
  record: {
    availability_state?: string | null;
    available_from?: string | null;
    availability_reason_id?: string | null;
    availability_note?: string | null;
    next_followup_date?: string | null;
  };
  onSaved: (next: Record<string, any>) => void;
}

export default function AvailabilityCard({ maidId, maidName, record, onSaved }: Props) {
  const [open, setOpen] = useState(false);
  const { reasons } = useEditReasons("availability" as any);

  const state = record.availability_state || "available_now";
  const def = AVAILABILITY_STATES.find((s) => s.value === state);
  const reasonLabel = reasons.find((r) => r.id === record.availability_reason_id)?.label;

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-4 sm:p-5 space-y-3">
        <header className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-primary">Availability Lifecycle</h3>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              When she can start, why, and when to follow up.
            </p>
          </div>
          <Button size="sm" onClick={() => setOpen(true)}>
            <Pencil className="mr-1 h-3 w-3" /> Update
          </Button>
        </header>

        <div className="space-y-2.5">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant={state === "available_now" ? "default" : state === "not_interested" || state === "unreachable" ? "destructive" : "secondary"}>
              {def?.label || state}
            </Badge>
            {record.available_from && (
              <span className="text-xs text-muted-foreground inline-flex items-center gap-1">
                <Calendar className="h-3 w-3" /> From {format(new Date(record.available_from), "dd MMM yyyy")}
              </span>
            )}
            {record.next_followup_date && (
              <span className="text-xs text-muted-foreground inline-flex items-center gap-1">
                <Clock className="h-3 w-3" /> Follow up {format(new Date(record.next_followup_date), "dd MMM yyyy")}
              </span>
            )}
          </div>

          {reasonLabel && (
            <p className="text-xs"><span className="text-muted-foreground">Reason: </span><span className="text-foreground">{reasonLabel}</span></p>
          )}
          {record.availability_note && (
            <p className="text-xs italic text-muted-foreground">"{record.availability_note}"</p>
          )}
        </div>
      </CardContent>

      <AvailabilityLifecycleDialog
        open={open}
        onClose={() => setOpen(false)}
        maidId={maidId}
        maidName={maidName}
        current={record}
        onSaved={onSaved}
      />
    </Card>
  );
}
