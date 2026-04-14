import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import { Loader2, Bell, CheckCircle2, Clock, Wallet, RefreshCw, AlertTriangle, Send, UserCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import TaskCard from "@/components/tasks/TaskCard";
import { useTasksData, TaskItem } from "@/hooks/useTasksData";

const EmptyState = () => (
  <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
    <CheckCircle2 className="h-10 w-10 mb-2 text-green-500" />
    <p className="text-sm font-medium">All clear! No pending tasks.</p>
  </div>
);

const TaskList = ({ items }: { items: TaskItem[] }) =>
  items.length === 0 ? <EmptyState /> : (
    <div className="space-y-1 mt-2">
      {items.map((task) => <TaskCard key={task.id} task={task} />)}
    </div>
  );

export default function Tasks() {
  const [searchParams] = useSearchParams();
  const defaultTab = searchParams.get("tab") || "all";
  const { loading, tasks } = useTasksData();

  const byType = useMemo(() => ({
    follow_up: tasks.filter((t) => t.type === "follow_up"),
    profile_sent: tasks.filter((t) => t.type === "profile_sent"),
    trial: tasks.filter((t) => t.type === "trial"),
    replacement: tasks.filter((t) => t.type === "replacement"),
    payment: tasks.filter((t) => t.type === "payment"),
    renewal: tasks.filter((t) => t.type === "renewal"),
  }), [tasks]);

  const urgentCount = tasks.filter((t) => t.priority === "urgent").length;

  if (loading) {
    return <AppLayout><div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div></AppLayout>;
  }

  return (
    <AppLayout>
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold text-foreground">Tasks</h2>
          {tasks.length > 0 && <Badge variant="destructive" className="text-xs">{tasks.length}</Badge>}
        </div>
        {urgentCount > 0 && (
          <Badge variant="destructive" className="text-xs">
            <AlertTriangle className="h-3 w-3 mr-1" /> {urgentCount} Urgent
          </Badge>
        )}
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-4">
        {[
          { label: "Follow-ups", count: byType.follow_up.length, icon: <Clock className="h-4 w-4" />, color: "text-orange-500" },
          { label: "Waiting", count: byType.profile_sent.length, icon: <Send className="h-4 w-4" />, color: "text-violet-500" },
          { label: "Trial", count: byType.trial.length, icon: <UserCheck className="h-4 w-4" />, color: "text-cyan-500" },
          { label: "Replace", count: byType.replacement.length, icon: <AlertTriangle className="h-4 w-4" />, color: "text-red-500" },
          { label: "Payments", count: byType.payment.length, icon: <Wallet className="h-4 w-4" />, color: "text-green-500" },
          { label: "Renewals", count: byType.renewal.length, icon: <RefreshCw className="h-4 w-4" />, color: "text-blue-500" },
        ].map((s) => (
          <div key={s.label} className="rounded-lg border border-border bg-card p-2 text-center">
            <div className={`text-xl font-bold ${s.color}`}>{s.count}</div>
            <div className="text-[10px] text-muted-foreground flex items-center justify-center gap-1">{s.icon}{s.label}</div>
          </div>
        ))}
      </div>

      <Tabs defaultValue={defaultTab}>
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="all">All ({tasks.length})</TabsTrigger>
          <TabsTrigger value="follow_up">Follow-ups ({byType.follow_up.length})</TabsTrigger>
          <TabsTrigger value="profile_sent">Waiting ({byType.profile_sent.length})</TabsTrigger>
          <TabsTrigger value="trial">Trial ({byType.trial.length})</TabsTrigger>
          <TabsTrigger value="replacement">Replace ({byType.replacement.length})</TabsTrigger>
          <TabsTrigger value="payment">Payments ({byType.payment.length})</TabsTrigger>
          <TabsTrigger value="renewal">Renewals ({byType.renewal.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="all"><TaskList items={tasks} /></TabsContent>
        <TabsContent value="follow_up"><TaskList items={byType.follow_up} /></TabsContent>
        <TabsContent value="profile_sent"><TaskList items={byType.profile_sent} /></TabsContent>
        <TabsContent value="trial"><TaskList items={byType.trial} /></TabsContent>
        <TabsContent value="replacement"><TaskList items={byType.replacement} /></TabsContent>
        <TabsContent value="payment"><TaskList items={byType.payment} /></TabsContent>
        <TabsContent value="renewal"><TaskList items={byType.renewal} /></TabsContent>
      </Tabs>
    </AppLayout>
  );
}
