import { useState, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import { Loader2, Bell, CheckCircle2, Clock, Wallet, RefreshCw, AlertTriangle, Send, UserCheck, Plus, Phone } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import TaskCard from "@/components/tasks/TaskCard";
import ManualTaskDialog from "@/components/tasks/ManualTaskDialog";
import DeleteConfirmDialog from "@/components/DeleteConfirmDialog";
import { useTasksData, TaskItem } from "@/hooks/useTasksData";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const EmptyState = () => (
  <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
    <CheckCircle2 className="h-10 w-10 mb-2 text-green-500" />
    <p className="text-sm font-medium">All clear! No pending tasks.</p>
  </div>
);

export default function Tasks() {
  const [searchParams] = useSearchParams();
  const defaultTab = searchParams.get("tab") || "all";
  const { loading, tasks, clients, refresh } = useTasksData();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editTask, setEditTask] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<TaskItem | null>(null);
  const [sourceFilter, setSourceFilter] = useState<"all" | "auto" | "manual">("all");

  const filtered = useMemo(() => {
    if (sourceFilter === "all") return tasks;
    return tasks.filter((t) => t.source === sourceFilter);
  }, [tasks, sourceFilter]);

  const byType = useMemo(() => ({
    follow_up: filtered.filter((t) => t.type === "follow_up"),
    profile_sent: filtered.filter((t) => t.type === "profile_sent"),
    trial: filtered.filter((t) => t.type === "trial"),
    replacement: filtered.filter((t) => t.type === "replacement"),
    payment: filtered.filter((t) => t.type === "payment"),
    renewal: filtered.filter((t) => t.type === "renewal"),
    other: filtered.filter((t) => ["call", "custom"].includes(t.type)),
  }), [filtered]);

  const urgentCount = filtered.filter((t) => t.priority === "urgent").length;

  const handleComplete = async (task: TaskItem) => {
    if (!task.manualTaskId) return;
    const { error } = await supabase.from("manual_tasks").update({ status: "completed", completed_at: new Date().toISOString() }).eq("id", task.manualTaskId);
    if (error) { toast.error("Failed to complete"); return; }
    toast.success("Task completed");
    refresh();
  };

  const handleEdit = (task: TaskItem) => {
    if (!task.manualTaskId) return;
    setEditTask({
      id: task.manualTaskId,
      client_id: task.link.replace("/client/", ""),
      task_type: task.type,
      title: task.title,
      notes: task.subtitle === "Manual task" ? "" : task.subtitle,
      priority: task.priority,
      due_date: task.dueDate,
    });
    setDialogOpen(true);
  };

  const handleDelete = async () => {
    if (!deleteTarget?.manualTaskId) return;
    const { error } = await supabase.from("manual_tasks").delete().eq("id", deleteTarget.manualTaskId);
    if (error) { toast.error("Failed to delete"); return; }
    toast.success("Task deleted");
    setDeleteTarget(null);
    refresh();
  };

  const TaskList = ({ items }: { items: TaskItem[] }) =>
    items.length === 0 ? <EmptyState /> : (
      <div className="space-y-1 mt-2">
        {items.map((task) => (
          <TaskCard key={task.id} task={task} onEdit={handleEdit} onComplete={handleComplete} onDelete={(t) => setDeleteTarget(t)} />
        ))}
      </div>
    );

  if (loading) {
    return <AppLayout><div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div></AppLayout>;
  }

  return (
    <AppLayout>
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold text-foreground">Tasks</h2>
          {filtered.length > 0 && <Badge variant="destructive" className="text-xs">{filtered.length}</Badge>}
        </div>
        <div className="flex items-center gap-2">
          {urgentCount > 0 && (
            <Badge variant="destructive" className="text-xs">
              <AlertTriangle className="h-3 w-3 mr-1" /> {urgentCount} Urgent
            </Badge>
          )}
          <Button size="sm" onClick={() => { setEditTask(null); setDialogOpen(true); }}>
            <Plus className="h-4 w-4 mr-1" /> Add Task
          </Button>
        </div>
      </div>

      {/* Source filter */}
      <div className="flex gap-2 mb-3">
        {(["all", "auto", "manual"] as const).map((s) => (
          <Button key={s} variant={sourceFilter === s ? "default" : "outline"} size="sm" onClick={() => setSourceFilter(s)} className="capitalize text-xs">
            {s === "all" ? "All Tasks" : s === "auto" ? "🤖 Auto" : "✋ Manual"}
          </Button>
        ))}
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-3 sm:grid-cols-7 gap-2 mb-4">
        {[
          { label: "Follow-ups", count: byType.follow_up.length, icon: <Clock className="h-3.5 w-3.5" />, color: "text-orange-500" },
          { label: "Waiting", count: byType.profile_sent.length, icon: <Send className="h-3.5 w-3.5" />, color: "text-violet-500" },
          { label: "Trial", count: byType.trial.length, icon: <UserCheck className="h-3.5 w-3.5" />, color: "text-cyan-500" },
          { label: "Replace", count: byType.replacement.length, icon: <AlertTriangle className="h-3.5 w-3.5" />, color: "text-red-500" },
          { label: "Payments", count: byType.payment.length, icon: <Wallet className="h-3.5 w-3.5" />, color: "text-green-500" },
          { label: "Renewals", count: byType.renewal.length, icon: <RefreshCw className="h-3.5 w-3.5" />, color: "text-blue-500" },
          { label: "Other", count: byType.other.length, icon: <Phone className="h-3.5 w-3.5" />, color: "text-teal-500" },
        ].map((s) => (
          <div key={s.label} className="rounded-lg border border-border bg-card p-2 text-center">
            <div className={`text-xl font-bold ${s.color}`}>{s.count}</div>
            <div className="text-[10px] text-muted-foreground flex items-center justify-center gap-1">{s.icon}{s.label}</div>
          </div>
        ))}
      </div>

      <Tabs defaultValue={defaultTab}>
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="all">All ({filtered.length})</TabsTrigger>
          <TabsTrigger value="follow_up">Follow-ups ({byType.follow_up.length})</TabsTrigger>
          <TabsTrigger value="profile_sent">Waiting ({byType.profile_sent.length})</TabsTrigger>
          <TabsTrigger value="trial">Trial ({byType.trial.length})</TabsTrigger>
          <TabsTrigger value="replacement">Replace ({byType.replacement.length})</TabsTrigger>
          <TabsTrigger value="payment">Payments ({byType.payment.length})</TabsTrigger>
          <TabsTrigger value="renewal">Renewals ({byType.renewal.length})</TabsTrigger>
          <TabsTrigger value="other">Other ({byType.other.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="all"><TaskList items={filtered} /></TabsContent>
        <TabsContent value="follow_up"><TaskList items={byType.follow_up} /></TabsContent>
        <TabsContent value="profile_sent"><TaskList items={byType.profile_sent} /></TabsContent>
        <TabsContent value="trial"><TaskList items={byType.trial} /></TabsContent>
        <TabsContent value="replacement"><TaskList items={byType.replacement} /></TabsContent>
        <TabsContent value="payment"><TaskList items={byType.payment} /></TabsContent>
        <TabsContent value="renewal"><TaskList items={byType.renewal} /></TabsContent>
        <TabsContent value="other"><TaskList items={byType.other} /></TabsContent>
      </Tabs>

      <ManualTaskDialog
        open={dialogOpen}
        onClose={() => { setDialogOpen(false); setEditTask(null); }}
        onSaved={refresh}
        editTask={editTask}
        clients={clients.map((c: any) => ({ id: c.id, client_name: c.client_name }))}
      />

      <DeleteConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Task"
        description={`Delete task "${deleteTarget?.title}"? This cannot be undone.`}
      />
    </AppLayout>
  );
}
