import { useState, useRef, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { ChevronDown } from "lucide-react";
import StageReasonDialog from "@/components/shared/StageReasonDialog";

interface Props {
  currentStage: string;
  stages: { id: string; name: string; category?: string }[];
  onChangeStage: (stage: string, reason?: string) => void;
}

const STAGE_COLORS: Record<string, string> = {
  fresh: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
  "ringing not responding": "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
  "ringing not responding 2": "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
  "active follow-up": "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300",
  "profile sent": "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300",
  "interview scheduled": "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300",
  "interview done": "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300",
  "trial scheduled": "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300",
  "trial completed": "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300",
  won: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
  closed: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
  lost: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
  "on hold": "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300",
};

function getColor(stage: string) {
  return STAGE_COLORS[stage.toLowerCase()] || "bg-secondary text-secondary-foreground";
}

export default function PipelineStageBadge({ currentStage, stages, onChangeStage }: Props) {
  const [open, setOpen] = useState(false);
  const [reasonType, setReasonType] = useState<"lost" | "hold" | null>(null);
  const [pendingStage, setPendingStage] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleSelect = (stageName: string) => {
    const lower = stageName.toLowerCase();
    if (lower === "lost") {
      setPendingStage(stageName);
      setReasonType("lost");
      setOpen(false);
      return;
    }
    if (lower === "on hold") {
      setPendingStage(stageName);
      setReasonType("hold");
      setOpen(false);
      return;
    }
    onChangeStage(stageName);
    setOpen(false);
  };

  const handleReasonConfirm = (reasons: string[], otherText: string) => {
    const allReasons = [...reasons, ...(otherText ? [`Other: ${otherText}`] : [])];
    onChangeStage(pendingStage, allReasons.join("; "));
    setReasonType(null);
    setPendingStage("");
  };

  return (
    <>
      <div className="relative" ref={ref}>
        <Badge
          className={`cursor-pointer text-[10px] px-2 py-0.5 gap-1 ${getColor(currentStage)}`}
          onClick={() => setOpen(!open)}
        >
          {currentStage || "Fresh"}
          <ChevronDown className="h-3 w-3" />
        </Badge>
        {open && (
          <div className="absolute right-0 top-full mt-1 z-50 min-w-[180px] max-h-[300px] overflow-y-auto rounded-md border bg-popover p-1 shadow-md">
            {stages.map((s) => (
              <button
                key={s.id}
                className={`w-full text-left px-2 py-1.5 text-xs rounded-sm hover:bg-accent transition-colors ${
                  s.name === currentStage ? "font-semibold bg-accent" : ""
                }`}
                onClick={() => handleSelect(s.name)}
              >
                <span className={`inline-block w-2 h-2 rounded-full mr-2 ${getColor(s.name).split(" ")[0]}`} />
                {s.name}
              </button>
            ))}
          </div>
        )}
      </div>
      {reasonType && (
        <StageReasonDialog
          open={!!reasonType}
          type={reasonType}
          onClose={() => { setReasonType(null); setPendingStage(""); }}
          onConfirm={handleReasonConfirm}
        />
      )}
    </>
  );
}
