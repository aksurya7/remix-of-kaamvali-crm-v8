// PHASE 1 — Availability Lifecycle timeline
// Reads maid_availability_history (DB-trigger populated) and shows a compact
// vertical timeline. Realtime subscription keeps it live during edits.

import { useEffect, useState } from "react";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, History } from "lucide-react";

interface Row {
  id: string;
  from_state: string | null;
  to_state: string;
  available_from_snapshot: string | null;
  next_followup_date_snapshot: string | null;
  reason_label: string | null;
  note: string | null;
  changed_by: string;
  changed_at: string;
  source: string;
}

const STATE_LABEL: Record<string, string> = {
  available_now: "Available Now",
  future: "Future",
  on_job: "On Job",
  notice_period: "Notice Period",
  gaav: "Gaav",
  unreachable: "Unreachable",
  not_interested: "Not Interested",
};

const STATE_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  available_now: "default",
  future: "secondary",
  on_job: "secondary",
  notice_period: "outline",
  gaav: "outline",
  unreachable: "destructive",
  not_interested: "destructive",
};

export default function AvailabilityTimeline({ maidId }: { maidId: string }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchRows = async () => {
    const { data } = await supabase
      .from("maid_availability_history")
      .select("*")
      .eq("maid_id", maidId)
      .order("changed_at", { ascending: false })
      .limit(50);
    setRows((data as any) || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchRows();
    const ch = supabase
      .channel(`mah_${maidId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "maid_availability_history", filter: `maid_id=eq.${maidId}` },
        () => fetchRows()
      )
      .subscribe();
    return () => { supabase.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maidId]);

  return (
    <Card>
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold text-primary">Availability Timeline</h3>
          {rows.length > 0 && (
            <Badge variant="outline" className="text-[10px] ml-auto">{rows.length} entries</Badge>
          )}
        </div>

        {loading ? (
          <div className="flex justify-center py-4"><Loader2 className="h-4 w-4 animate-spin text-primary" /></div>
        ) : rows.length === 0 ? (
          <p className="text-xs text-muted-foreground italic">No availability changes recorded yet.</p>
        ) : (
          <ol className="space-y-2">
            {rows.map((r) => (
              <li key={r.id} className="rounded-md border border-border p-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  {r.from_state && (
                    <>
                      <Badge variant="outline" className="text-[10px]">{STATE_LABEL[r.from_state] ?? r.from_state}</Badge>
                      <span className="text-muted-foreground">→</span>
                    </>
                  )}
                  <Badge variant={STATE_VARIANT[r.to_state] ?? "outline"} className="text-[10px]">
                    {STATE_LABEL[r.to_state] ?? r.to_state}
                  </Badge>
                  {r.source !== "manual" && (
                    <Badge variant="secondary" className="text-[10px]">{r.source}</Badge>
                  )}
                  <span className="ml-auto text-[10px] text-muted-foreground">
                    {format(new Date(r.changed_at), "dd MMM yyyy · HH:mm")}
                  </span>
                </div>
                <div className="mt-1 text-muted-foreground space-y-0.5">
                  {r.reason_label && <div>Reason: <span className="text-foreground">{r.reason_label}</span></div>}
                  {r.available_from_snapshot && (
                    <div>Available from: <span className="text-foreground">{format(new Date(r.available_from_snapshot), "dd MMM yyyy")}</span></div>
                  )}
                  {r.next_followup_date_snapshot && (
                    <div>Next follow-up: <span className="text-foreground">{format(new Date(r.next_followup_date_snapshot), "dd MMM yyyy")}</span></div>
                  )}
                  {r.note && <div className="italic">"{r.note}"</div>}
                  <div className="text-[10px]">by {r.changed_by}</div>
                </div>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
