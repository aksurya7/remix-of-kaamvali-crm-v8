import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { LucideIcon } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface StatCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  trend?: string;
  className?: string;
  explorerLink?: string;
}

export default function StatCard({ label, value, icon: Icon, trend, className, explorerLink }: StatCardProps) {
  const navigate = useNavigate();
  const clickable = !!explorerLink;

  return (
    <Card
      className={cn(clickable && "cursor-pointer hover:shadow-md hover:border-primary/30 transition-all", className)}
      onClick={() => clickable && navigate(explorerLink!)}
    >
      <CardContent className="flex items-center gap-3 p-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
          <Icon className="h-5 w-5 text-primary" />
        </div>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="text-xl font-bold text-foreground">{value}</p>
          {trend && <p className="text-[10px] text-secondary">{trend}</p>}
        </div>
      </CardContent>
    </Card>
  );
}
