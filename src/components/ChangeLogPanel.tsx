// PHASE C — Inline change-log panel (replaces the dialog viewer on profiles).
// Renders the audit trail directly inside the profile page, so operators can
// scan history without losing their place. Subscribes to realtime change_logs
// inserts so new edits show up immediately after a save.

import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, History, RefreshCw, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface Props {
  entityType: "maid" | "client" | "contract" | "requirement";
  entityId: string;
  /** Optional pretty title — falls back to "Change History". */
  title?: string;
  /** Cap of rows fetched per refresh. Most profiles never need more. */
  limit?: number;
  /** Page size for inline pagination. */
  pageSize?: number;
}

export default function ChangeLogPanel({ entityType, entityId, title, limit = 500, pageSize = 10 }: Props) {
  const [logs, setLogs] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");

  const fetchLogs = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("change_logs")
      .select("*")
      .eq("entity_type", entityType)
      .eq("entity_id", entityId)
      .order("created_at", { ascending: false })
      .limit(limit);
    setLogs(data || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchLogs();
    // Realtime: prepend any new change for this entity.
    const channel = supabase
      .channel(`change_logs_${entityType}_${entityId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "change_logs", filter: `entity_id=eq.${entityId}` },
        (payload) => {
          const row: any = payload.new;
          if (row?.entity_type === entityType) {
            setLogs((prev) => [row, ...prev].slice(0, limit));
          }
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entityType, entityId]);

  const filtered = q.trim()
    ? logs.filter((l) => {
        const needle = q.toLowerCase();
        return (
          (l.field_name || "").toLowerCase().includes(needle) ||
          (l.reason || "").toLowerCase().includes(needle) ||
          (l.old_value || "").toLowerCase().includes(needle) ||
          (l.new_value || "").toLowerCase().includes(needle) ||
          (l.changed_by || "").toLowerCase().includes(needle)
        );
      })
    : logs;

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  useEffect(() => { setPage(1); }, [q]);


  return (
    <Card>
      <CardContent className="p-4">
        <div className="mb-3 flex items-center gap-2">
          <History className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold text-foreground">{title || "Change History"}</h3>
          <Badge variant="outline" className="text-[10px]">{logs.length}</Badge>
          <div className="flex-1" />
          <div className="relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Filter field / reason…"
              className="h-7 pl-7 w-48 text-xs"
            />
          </div>
          <Button size="sm" variant="ghost" onClick={fetchLogs} disabled={loading}>
            <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>

        {loading && logs.length === 0 ? (
          <div className="flex justify-center py-6">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
          </div>
        ) : filtered.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-6">
            {q ? "No matching changes." : "No changes recorded yet."}
          </p>
        ) : (
          <>
            <div className="space-y-2">
              {paged.map((log) => (
                <div key={log.id} className="rounded-md border border-border bg-muted/30 p-2.5">
                  <div className="flex items-center justify-between mb-1">
                    <Badge variant="outline" className="text-[10px]">{log.field_name}</Badge>
                    <span className="text-[10px] text-muted-foreground">
                      {new Date(log.created_at).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-muted-foreground line-through break-all">{log.old_value || "—"}</span>
                    <span className="text-muted-foreground">→</span>
                    <span className="font-medium text-foreground break-all">{log.new_value || "—"}</span>
                  </div>
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    By <span className="text-foreground">{log.changed_by}</span> · Reason:{" "}
                    <span className="italic">{log.reason}</span>
                  </p>
                </div>
              ))}
            </div>
            {totalPages > 1 && (
              <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filtered.length)} of {filtered.length}
                </span>
                <div className="flex items-center gap-1">
                  <Button size="sm" variant="outline" className="h-7 px-2" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                    Prev
                  </Button>
                  <span className="px-2">Page {safePage} / {totalPages}</span>
                  <Button size="sm" variant="outline" className="h-7 px-2" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
