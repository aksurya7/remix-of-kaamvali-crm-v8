import { useNavigate } from "react-router-dom";
import { Clock, Wallet, RefreshCw, ChevronRight, Phone, UserCheck, AlertTriangle, Send, Edit2, CheckCircle, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TaskItem } from "@/hooks/useTasksData";
import { format } from "date-fns";

const typeConfig: Record<string, { icon: React.ReactNode; label: string }> = {
  follow_up: { icon: <Clock className="h-4 w-4 text-orange-500" />, label: "Follow-up" },
  profile_sent: { icon: <Send className="h-4 w-4 text-violet-500" />, label: "Waiting" },
  trial: { icon: <UserCheck className="h-4 w-4 text-cyan-500" />, label: "Trial" },
  replacement: { icon: <AlertTriangle className="h-4 w-4 text-red-500" />, label: "Replacement" },
  renewal: { icon: <RefreshCw className="h-4 w-4 text-blue-500" />, label: "Renewal" },
  payment: { icon: <Wallet className="h-4 w-4 text-green-500" />, label: "Payment" },
  call: { icon: <Phone className="h-4 w-4 text-teal-500" />, label: "Call" },
  custom: { icon: <Clock className="h-4 w-4 text-amber-500" />, label: "Custom" },
};

const priorityVariant = (p: string) =>
  p === "urgent" ? "destructive" : p === "normal" ? "default" : "secondary";

interface Props {
  task: TaskItem;
  onEdit?: (task: TaskItem) => void;
  onComplete?: (task: TaskItem) => void;
  onDelete?: (task: TaskItem) => void;
}

export default function TaskCard({ task, onEdit, onComplete, onDelete }: Props) {
  const navigate = useNavigate();
  const config = typeConfig[task.type] || typeConfig.follow_up;

  const handleCall = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (task.clientPhone) window.open(`tel:${task.clientPhone}`, "_self");
  };

  const handleWhatsApp = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (task.clientPhone) {
      const phone = task.clientPhone.replace(/\D/g, "");
      window.open(`https://wa.me/91${phone}`, "_blank");
    }
  };

  return (
    <button
      onClick={() => navigate(task.link)}
      className="flex w-full items-center gap-3 rounded-lg border border-border bg-card px-4 py-3 text-left hover:bg-accent transition-colors"
    >
      {config.icon}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-medium text-sm text-foreground truncate">{task.clientName}</span>
          <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded shrink-0">{config.label}</span>
          <span className={`text-[9px] px-1.5 py-0.5 rounded shrink-0 ${task.source === "auto" ? "bg-blue-500/10 text-blue-600" : "bg-amber-500/10 text-amber-600"}`}>
            {task.source === "auto" ? "Auto" : "Manual"}
          </span>
        </div>
        <div className="text-xs text-muted-foreground truncate">{task.title}: {task.subtitle}</div>
        {task.dueDate && (
          <div className="text-[10px] text-muted-foreground">Due: {format(new Date(task.dueDate), "dd MMM yyyy")}</div>
        )}
      </div>

      {task.clientPhone && (
        <div className="flex gap-1 shrink-0">
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleCall} title="Call">
            <Phone className="h-3.5 w-3.5" />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7 text-green-600" onClick={handleWhatsApp} title="WhatsApp">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/><path d="M12 0C5.373 0 0 5.373 0 12c0 2.625.846 5.059 2.284 7.034L.789 23.492a.75.75 0 00.917.918l4.458-1.495A11.945 11.945 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22c-2.34 0-4.497-.794-6.213-2.129l-.435-.345-2.634.883.883-2.634-.345-.435A9.963 9.963 0 012 12C2 6.477 6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z"/></svg>
          </Button>
        </div>
      )}

      {task.source === "manual" && (
        <div className="flex gap-1 shrink-0">
          <Button variant="ghost" size="icon" className="h-7 w-7 text-green-600" onClick={(e) => { e.stopPropagation(); onComplete?.(task); }} title="Complete">
            <CheckCircle className="h-3.5 w-3.5" />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={(e) => { e.stopPropagation(); onEdit?.(task); }} title="Edit">
            <Edit2 className="h-3.5 w-3.5" />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={(e) => { e.stopPropagation(); onDelete?.(task); }} title="Delete">
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}

      <Badge variant={priorityVariant(task.priority)} className="shrink-0 text-[10px] capitalize">
        {task.priority}
      </Badge>
      <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
    </button>
  );
}
