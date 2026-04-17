import { useEffect, useState } from "react";
import AppLayout from "@/components/layout/AppLayout";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, Bell, AlertTriangle, ExternalLink, RefreshCw, User, Users, FileText, Globe, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { format, formatDistanceToNow } from "date-fns";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import ManualTaskDialog from "@/components/tasks/ManualTaskDialog";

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
  entity_name?: string;
  entity_type?: string;
  task_status?: string;
  task_title?: string;
  is_overdue?: boolean;
  assignee_name?: string;
  reminder_at?: string;
}

const entityIcon = (t?: string) => {
  if (t === "client") return <User className="h-3 w-3" />;
  if (t === "maid") return <Users className="h-3 w-3" />;
  if (t === "contract") return <FileText className="h-3 w-3" />;
  return <Globe className="h-3 w-3" />;
};

export default function RemindersActivity() {
  const [loading, setLoading] = useState(true);
  const [logs, setLogs] = useState<EnrichedLog[]>([]);
  const [filter, setFilter] = useState<"all" | "notified" | "escalated" | "pending">("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const navigate = useNavigate();

  const load = async () => {
    setLoading(true);
    const { data: rawLogs } = await supabase
      .from("reminder_logs")
      .select("*")
      .order("triggered_at", { ascending: false })
      .limit(150);

    const taskIds = Array.from(new Set((rawLogs ?? []).map((l: any) => l.task_id)));

    const { data: tasks } = taskIds.length
      ? await supabase
          .from("manual_tasks")
          .select("id, status, title, is_overdue, entity_type, entity_id, client_id, assigned_to_user_id, reminder_at")
          .in("id", taskIds)
      : { data: [] as any[] };

    const taskList = tasks || [];
    const clientIds = Array.from(new Set(taskList.filter((t: any) => (t.entity_type || "client") === "client" && t.entity_id).map((t: any) => t.entity_id)));
    const maidIds = Array.from(new Set(taskList.filter((t: any) => t.entity_type === "maid" && t.entity_id).map((t: any) => t.entity_id)));
    const userIds = Array.from(new Set(taskList.map((t: any) => t.assigned_to_user_id).filter(Boolean)));

    const [{ data: clients }, { data: maids }, { data: profiles }] = await Promise.all([
      clientIds.length ? supabase.from("clients").select("id, client_name").in("id", clientIds) : Promise.resolve({ data: [] as any[] }),
      maidIds.length ? supabase.from("maids").select("id, name").in("id", maidIds) : Promise.resolve({ data: [] as any[] }),
      userIds.length ? supabase.from("profiles").select("id, full_name, email").in("id", userIds) : Promise.resolve({ data: [] as any[] }),
    ]);

    const taskMap = new Map(taskList.map((t: any) => [t.id, t]));
    const clientMap = new Map((clients ?? []).map((c: any) => [c.id, c.client_name]));
    const maidMap = new Map((maids ?? []).map((m: any) => [m.id, m.name]));
    const userMap = new Map((profiles ?? []).map((p: any) => [p.id, p.full_name || p.email]));

    setLogs(
      (rawLogs ?? []).map((l: any) => {
        const t = taskMap.get(l.task_id) as any;
        const et = t?.entity_type || "client";
        let entityName = "—";
        if (et === "client") entityName = clientMap.get(t?.entity_id || t?.client_id || l.client_id) || "Unknown";
        else if (et === "maid") entityName = maidMap.get(t?.entity_id) || "Unknown maid";
        else if (et === "contract") entityName = "Contract " + (t?.entity_id?.slice(0, 8) || "");
        else if (et === "general") entityName = "General";
        return {
          ...l,
          entity_type: et,
          entity_name: entityName,
          task_status: t?.status,
          task_title: t?.title ?? l.payload?.title ?? "Task",
          is_overdue: t?.is_overdue,
          assignee_name: t?.assigned_to_user_id ? (userMap.get(t.assigned_to_user_id) || "—") : "Unassigned",
          reminder_at: t?.reminder_at,
        };
      }),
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
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={triggerNow}>
            <RefreshCw className="h-3.5 w-3.5 mr-1" /> Run cron now
          </Button>
          <Button size="sm" onClick={() => setDialogOpen(true)}>
            <Plus className="h-3.5 w-3.5 mr-1" /> New Reminder
          </Button>
        </div>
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
                    <th className="text-left px-3 py-2 font-medium">Type</th>
                    <th className="text-left px-3 py-2 font-medium">Entity</th>
                    <th className="text-left px-3 py-2 font-medium">Task</th>
                    <th className="text-left px-3 py-2 font-medium">Assigned</th>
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
                      <td className="px-3 py-2">
                        <Badge variant="outline" className="text-[10px] gap-1 capitalize">
                          {entityIcon(l.entity_type)} {l.entity_type || "client"}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 font-medium text-foreground">{l.entity_name}</td>
                      <td className="px-3 py-2 text-foreground max-w-[220px] truncate">{l.task_title}</td>
                      <td className="px-3 py-2 text-muted-foreground">{l.assignee_name}</td>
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

      <ManualTaskDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSaved={load}
      />
    </AppLayout>
  );
}
