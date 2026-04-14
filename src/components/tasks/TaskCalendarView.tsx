import { useState, useMemo } from "react";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isSameMonth, startOfWeek, endOfWeek, isToday, isBefore } from "date-fns";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { TaskItem } from "@/hooks/useTasksData";

interface Props {
  tasks: TaskItem[];
  onDateClick: (date: Date) => void;
  onTaskClick: (task: TaskItem) => void;
}

export default function TaskCalendarView({ tasks, onDateClick, onTaskClick }: Props) {
  const [currentMonth, setCurrentMonth] = useState(new Date());

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const calStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const calEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
  const days = eachDayOfInterval({ start: calStart, end: calEnd });

  const tasksByDate = useMemo(() => {
    const map: Record<string, TaskItem[]> = {};
    tasks.forEach((t) => {
      const dateStr = t.dueDate || t.createdAt;
      if (!dateStr) return;
      const key = format(new Date(dateStr), "yyyy-MM-dd");
      if (!map[key]) map[key] = [];
      map[key].push(t);
    });
    return map;
  }, [tasks]);

  const prevMonth = () => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1));
  const nextMonth = () => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1));

  const priorityColor = (p: string) =>
    p === "urgent" ? "bg-red-500" : p === "normal" ? "bg-amber-500" : "bg-green-500";

  return (
    <div className="border border-border rounded-lg bg-card overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-border">
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={prevMonth}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <h3 className="text-sm font-semibold">{format(currentMonth, "MMMM yyyy")}</h3>
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={nextMonth}>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {/* Day headers */}
      <div className="grid grid-cols-7 border-b border-border">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <div key={d} className="text-center text-[10px] font-medium text-muted-foreground py-1.5">{d}</div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7">
        {days.map((day, i) => {
          const key = format(day, "yyyy-MM-dd");
          const dayTasks = tasksByDate[key] || [];
          const inMonth = isSameMonth(day, currentMonth);
          const today = isToday(day);
          const overdue = isBefore(day, new Date()) && dayTasks.some((t) => t.priority === "urgent");

          return (
            <div
              key={i}
              className={cn(
                "min-h-[72px] border-b border-r border-border p-1 cursor-pointer hover:bg-accent/50 transition-colors relative group",
                !inMonth && "bg-muted/30",
                today && "bg-primary/5",
                overdue && "bg-red-500/5"
              )}
              onClick={() => onDateClick(day)}
            >
              <div className="flex items-center justify-between">
                <span className={cn(
                  "text-[11px] font-medium",
                  !inMonth && "text-muted-foreground/50",
                  today && "text-primary font-bold",
                )}>
                  {format(day, "d")}
                </span>
                <Plus className="h-3 w-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>

              <div className="space-y-0.5 mt-0.5">
                {dayTasks.slice(0, 3).map((task) => (
                  <button
                    key={task.id}
                    className={cn(
                      "w-full text-left text-[9px] px-1 py-0.5 rounded truncate flex items-center gap-1",
                      "hover:ring-1 hover:ring-primary/30 transition-all",
                      task.priority === "urgent" ? "bg-red-500/10 text-red-700 dark:text-red-400" :
                      task.priority === "normal" ? "bg-amber-500/10 text-amber-700 dark:text-amber-400" :
                      "bg-green-500/10 text-green-700 dark:text-green-400"
                    )}
                    onClick={(e) => { e.stopPropagation(); onTaskClick(task); }}
                  >
                    <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", priorityColor(task.priority))} />
                    <span className="truncate">{task.title || task.clientName}</span>
                  </button>
                ))}
                {dayTasks.length > 3 && (
                  <span className="text-[9px] text-muted-foreground pl-1">+{dayTasks.length - 3} more</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
