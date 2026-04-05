import { Progress } from "@/components/ui/progress";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface Props {
  percentage: number;
  missing?: string[];
  compact?: boolean;
}

export default function ProfileCompletionBar({ percentage, missing = [], compact = false }: Props) {
  const color = percentage >= 80 ? "text-green-600" : percentage >= 50 ? "text-yellow-600" : "text-red-600";

  if (compact) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <div className="flex items-center gap-1.5 min-w-[80px]">
            <Progress value={percentage} className="h-1.5 flex-1" />
            <span className={`text-[10px] font-semibold ${color}`}>{percentage}%</span>
          </div>
        </TooltipTrigger>
        {missing.length > 0 && (
          <TooltipContent side="bottom" className="max-w-[200px]">
            <p className="text-xs font-medium mb-1">Missing:</p>
            <p className="text-xs text-muted-foreground">{missing.join(", ")}</p>
          </TooltipContent>
        )}
      </Tooltip>
    );
  }

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">Profile Completion</span>
        <span className={`text-xs font-bold ${color}`}>{percentage}%</span>
      </div>
      <Progress value={percentage} className="h-2" />
      {missing.length > 0 && (
        <p className="text-[10px] text-muted-foreground">Missing: {missing.slice(0, 3).join(", ")}{missing.length > 3 ? ` +${missing.length - 3} more` : ""}</p>
      )}
    </div>
  );
}
