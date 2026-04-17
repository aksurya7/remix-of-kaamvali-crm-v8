import { useState, useEffect, useMemo } from "react";
import { Bell } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { format, isPast } from "date-fns";

interface ReminderTask {
  id: string;
  title: string;
  client_id: string;
  reminder_at: string;
  due_date: string | null;
  priority: string;
  is_overdue: boolean;
}

export default function TaskNotificationBell() {
  const [tasks, setTasks] = useState<ReminderTask[]>([]);
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const loadReminders = async () => {
    const now = new Date().toISOString();
    // Get tasks with triggered reminders or overdue
    const { data } = await supabase
      .from("manual_tasks")
      .select("id, title, client_id, reminder_at, due_date, priority, is_overdue")
      .eq("status", "open")
      .or(`reminder_at.lte.${now},is_overdue.eq.true`)
      .order("reminder_at", { ascending: true })
      .limit(20);
    setTasks((data as ReminderTask[]) || []);
  };

  // Mark overdue tasks — only runs if there are candidates, throttled to once per 10 min
  const markOverdue = async () => {
    const lastRun = Number(sessionStorage.getItem("overdue_last_run") || 0);
    if (Date.now() - lastRun < 10 * 60 * 1000) return;
    const today = format(new Date(), "yyyy-MM-dd");
    // Check if any candidates exist before issuing UPDATE
    const { count } = await supabase
      .from("manual_tasks")
      .select("id", { count: "exact", head: true })
      .eq("status", "open")
      .eq("is_overdue", false)
      .lt("due_date", today)
      .not("due_date", "is", null);
    if ((count || 0) > 0) {
      await supabase
        .from("manual_tasks")
        .update({ is_overdue: true })
        .eq("status", "open")
        .eq("is_overdue", false)
        .lt("due_date", today)
        .not("due_date", "is", null);
    }
    sessionStorage.setItem("overdue_last_run", String(Date.now()));
  };

  useEffect(() => {
    markOverdue().then(loadReminders);
    // Refresh reminder list every 2 min; overdue update self-throttles to 10 min
    const interval = setInterval(() => {
      markOverdue().then(loadReminders);
    }, 120000);
    return () => clearInterval(interval);
  }, []);

  const count = tasks.length;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative h-8 w-8">
          <Bell className="h-4 w-4" />
          {count > 0 && (
            <Badge variant="destructive" className="absolute -top-1 -right-1 h-4 min-w-4 px-1 text-[9px] flex items-center justify-center">
              {count}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="px-3 py-2 border-b border-border">
          <h4 className="text-sm font-semibold">Notifications</h4>
          <p className="text-[10px] text-muted-foreground">{count} pending reminder{count !== 1 ? "s" : ""}</p>
        </div>
        <div className="max-h-64 overflow-y-auto">
          {tasks.length === 0 ? (
            <div className="py-6 text-center text-sm text-muted-foreground">All clear! 🎉</div>
          ) : (
            tasks.map((t) => (
              <button
                key={t.id}
                className="w-full flex items-start gap-2 px-3 py-2 hover:bg-accent text-left border-b border-border last:border-0 transition-colors"
                onClick={() => { setOpen(false); navigate(`/tasks?focus=${t.id}`); }}
              >
                <span className={`mt-1 h-2 w-2 rounded-full shrink-0 ${
                  t.is_overdue ? "bg-red-500" : t.priority === "urgent" ? "bg-red-500" : "bg-amber-500"
                }`} />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium truncate">{t.title}</p>
                  <p className="text-[10px] text-muted-foreground">
                    {t.is_overdue && <span className="text-red-500 font-medium">Overdue · </span>}
                    {t.due_date ? `Due ${format(new Date(t.due_date), "dd MMM")}` : "No due date"}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
        <div className="px-3 py-2 border-t border-border flex gap-2">
          <Button variant="outline" size="sm" className="flex-1 text-xs" onClick={() => { setOpen(false); navigate("/tasks"); }}>
            All tasks
          </Button>
          <Button variant="outline" size="sm" className="flex-1 text-xs" onClick={() => { setOpen(false); navigate("/admin/reminders"); }}>
            Activity log
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
