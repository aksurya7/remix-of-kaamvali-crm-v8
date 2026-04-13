import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, Clock } from "lucide-react";

interface TimelineEvent {
  timestamp: string;
  action: string;
  user: string;
  type: "created" | "payment" | "status" | "replacement" | "renewal";
}

export default function ContractTimeline({ contractId, contract }: { contractId: string; contract: any }) {
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const build = async () => {
      const timeline: TimelineEvent[] = [];

      // Contract created
      timeline.push({
        timestamp: contract.created_at,
        action: "Contract created",
        user: "Admin",
        type: "created",
      });

      // Payment received
      if (contract.fee_received) {
        timeline.push({
          timestamp: contract.updated_at || contract.created_at,
          action: `Payment received — ₹${(contract.total_fee || 0).toLocaleString()}${contract.payment_mode ? ` via ${contract.payment_mode}` : ""}`,
          user: "Admin",
          type: "payment",
        });
      }

      // Trial completed
      if (contract.trial_completed) {
        timeline.push({
          timestamp: contract.updated_at || contract.created_at,
          action: `Trial completed (${contract.trial_days || 2} days)`,
          user: "Admin",
          type: "status",
        });
      }

      // Status changes
      if (contract.status === "cancelled" && contract.cancelled_at) {
        timeline.push({
          timestamp: contract.cancelled_at,
          action: `Contract cancelled${contract.cancel_reason ? `: ${contract.cancel_reason}` : ""}`,
          user: "Admin",
          type: "status",
        });
      }

      if (contract.status === "completed") {
        timeline.push({
          timestamp: contract.end_date || contract.updated_at,
          action: "Contract completed (expired)",
          user: "System",
          type: "status",
        });
      }

      // Renewal
      if (contract.renewal_of) {
        timeline.push({
          timestamp: contract.created_at,
          action: "Renewed from previous contract",
          user: "Admin",
          type: "renewal",
        });
      }

      // Replacements
      const { data: replacements } = await supabase
        .from("client_replacements")
        .select("*, old_maid:maids!client_replacements_old_maid_id_fkey(name), new_maid:maids!client_replacements_new_maid_id_fkey(name)")
        .eq("client_id", contract.client_id)
        .order("created_at", { ascending: true });

      // If replacement query fails (no FK), try without joins
      if (!replacements) {
        const { data: reps } = await supabase
          .from("client_replacements")
          .select("*")
          .eq("client_id", contract.client_id)
          .order("created_at", { ascending: true });
        (reps || []).forEach(r => {
          timeline.push({
            timestamp: r.created_at || r.replacement_date,
            action: `Replacement${r.reason ? `: ${r.reason}` : ""}`,
            user: r.requested_by || "Client",
            type: "replacement",
          });
        });
      } else {
        replacements.forEach(r => {
          const oldName = (r as any).old_maid?.name;
          const newName = (r as any).new_maid?.name;
          timeline.push({
            timestamp: r.created_at || r.replacement_date,
            action: `Replacement${oldName ? ` (${oldName} → ${newName || "pending"})` : ""}${r.reason ? `: ${r.reason}` : ""}`,
            user: r.requested_by || "Client",
            type: "replacement",
          });
        });
      }

      timeline.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
      setEvents(timeline);
      setLoading(false);
    };
    build();
  }, [contractId, contract]);

  const typeColors: Record<string, string> = {
    created: "bg-primary",
    payment: "bg-green-500",
    status: "bg-blue-500",
    replacement: "bg-yellow-500",
    renewal: "bg-purple-500",
  };

  if (loading) return <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />;
  if (events.length === 0) return null;

  return (
    <div className="space-y-1 pt-2">
      <p className="text-[10px] font-semibold text-muted-foreground flex items-center gap-1">
        <Clock className="h-3 w-3" /> Timeline
      </p>
      <div className="relative ml-2 border-l border-border pl-3 space-y-2">
        {events.map((e, i) => (
          <div key={i} className="relative">
            <div className={`absolute -left-[15px] top-1 h-2 w-2 rounded-full ${typeColors[e.type] || "bg-muted-foreground"}`} />
            <p className="text-[10px] text-foreground">{e.action}</p>
            <p className="text-[9px] text-muted-foreground">
              {new Date(e.timestamp).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
              {" · "}{e.user}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
