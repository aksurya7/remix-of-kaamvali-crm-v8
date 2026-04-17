import { useEffect, useState } from "react";
import AppLayout from "@/components/layout/AppLayout";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, Bell, AlertTriangle, ExternalLink, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { format, formatDistanceToNow } from "date-fns";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

interface LogRow {
  id: string;
  task_id: string;
  client_id: string | null;
  channel: string;
  status: string;
  payload: any;
  triggered_at: string;
  error: string | null;
}

interface EnrichedLog extends LogRow {
  client_name?: string;
  task_status?: string;
  task_title?: string;
  is_overdue?: boolean;
}

export default function RemindersActivity() {
  const [loading, setLoading] = useState(true);
  const [logs, setLogs] = useState<EnrichedLog[]>([]);
  const [filter, setFilter] = useState<"all" | "notified" | "escalated" | "pending">("all");
  const navigate = useNavigate();

  const load = async () => {
    setLoading(true);
    const { data: rawLogs } = await supabase
      .from("reminder_logs")
      .select("*")
      .order("triggered_at", { ascending: false })
      .limit(150);

    const taskIds = Array.from(new Set((rawLogs ?? []).map((l: any) => l.task_id)));
    const clientIds = Array.from(new Set((rawLogs ?? []).map((l: any) => l.client_id).filter(Boolean)));

    const [{ data: tasks }, { data: clients }] = await Promise.all([
      taskIds.length
        ? supabase.from("manual_tasks").select("id, status, title, is_overdue").in("id", taskIds)
        : Promise.resolve({ data: [] as any[] }),
      clientIds.length
        ? supabase.from("clients").select("id, client_name").in("id", clientIds)
        : Promise.resolve({ data: [] as any[] }),
    ]);

    const taskMap = new Map((tasks ?? []).map((t: any) => [t.id, t]));
    const clientMap = new Map((clients ?? []).map((c: any) => [c.id, c.client_name]));

    setLogs(
      (rawLogs ?? []).map((l: any) => ({
        ...l,
        client_name: l.client_id ? clientMap.get(l.client_id) ?? "Unknown" : "—",
        task_status: taskMap.get(l.task_id)?.status,
        task_title: taskMap.get(l.task_id)?.title ?? l.payload?.title ?? "Task",
        is_overdue: taskMap.get(l.task_id)?.is_overdue,
      })),
    );
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const triggerNow = async () => {
    toast.info("Running reminder cron...");
    try {
      await supabase.functions.invoke("send-reminders");
      toast.success("Reminder cron executed");
      load();
    } catch (e) {
      toast.error("Failed to invoke cron");
    }
  };

  const filtered = logs.filter((l) => {
    if (filter === "all") return true;
    if (filter === "pending") return l.task_status === "open";
    return l.status === filter;
  });

  const counts = {
    all: logs.length,
    notified: logs.filter((l) => l.status === "notified").length,
    escalated: logs.filter((l) => l.status === "escalated").length,
    pending: logs.filter((l) => l.task_status === "open").length,
  };

  const statusBadge = (s: string) => {
    if (s === "escalated")
      return <Badge variant="destructive" className="text-[10px]"><AlertTriangle className="h-2.5 w-2.5 mr-1" />Escalated</Badge>;
    if (s === "notified")
      return <Badge className="text-[10px] bg-amber-500 hover:bg-amber-600">Notified</Badge>;
    return <Badge variant="outline" className="text-[10px]">{s}</Badge>;
  };

  if (loading) {
    return <AppLayout><div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div></AppLayout>;
  }

  return (
    <AppLayout>
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold text-foreground">Reminder Activity</h2>
          <Badge variant="secondary" className="text-xs">{logs.length} recent</Badge>
        </div>
        <Button size="sm" variant="outline" onClick={triggerNow}>
          <RefreshCw className="h-3.5 w-3.5 mr-1" /> Run cron now
        </Button>
      </div>

      <Tabs value={filter} onValueChange={(v) => setFilter(v as any)}>
        <TabsList>
          <TabsTrigger value="all">All ({counts.all})</TabsTrigger>
          <TabsTrigger value="notified">Notified ({counts.notified})</TabsTrigger>
          <TabsTrigger value="escalated">Escalated ({counts.escalated})</TabsTrigger>
          <TabsTrigger value="pending">Still Open ({counts.pending})</TabsTrigger>
        </TabsList>
        <TabsContent value={filter} className="mt-3">
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-sm text-muted-foreground">No reminders here.</div>
          ) : (
            <div className="rounded-lg border border-border bg-card overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-muted text-muted-foreground">
                  <tr>
                    <th className="text-left px-3 py-2 font-medium">Status</th>
                    <th className="text-left px-3 py-2 font-medium">Client</th>
                    <th className="text-left px-3 py-2 font-medium">Task</th>
                    <th className="text-left px-3 py-2 font-medium">Channel</th>
                    <th className="text-left px-3 py-2 font-medium">Triggered</th>
                    <th className="text-right px-3 py-2 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((l) => (
                    <tr key={l.id} className="border-t border-border hover:bg-muted/40">
                      <td className="px-3 py-2">
                        <div className="flex flex-col gap-1">
                          {statusBadge(l.status)}
                          {l.is_overdue && <Badge variant="destructive" className="text-[9px]">Overdue</Badge>}
                          {l.task_status === "completed" && <Badge variant="outline" className="text-[9px]">Done</Badge>}
                        </div>
                      </td>
                      <td className="px-3 py-2 font-medium text-foreground">{l.client_name}</td>
                      <td className="px-3 py-2 text-foreground max-w-[260px] truncate">{l.task_title}</td>
                      <td className="px-3 py-2 capitalize text-muted-foreground">{l.channel}</td>
                      <td className="px-3 py-2 text-muted-foreground">
                        <div>{format(new Date(l.triggered_at), "dd MMM, HH:mm")}</div>
                        <div className="text-[10px]">{formatDistanceToNow(new Date(l.triggered_at), { addSuffix: true })}</div>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-[10px]"
                          onClick={() => navigate(`/tasks?focus=${l.task_id}`)}
                        >
                          Open task <ExternalLink className="h-3 w-3 ml-1" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </AppLayout>
  );
}
