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
  fresh: "bg-info-muted text-info-muted-foreground",
  "ringing not responding": "bg-warning-muted text-warning-muted-foreground",
  "ringing not responding 2": "bg-warning-muted text-warning-muted-foreground",
  "active follow-up": "bg-warning-muted text-warning-muted-foreground",
  "profile sent": "bg-purple-muted text-purple-muted-foreground",
  "interview scheduled": "bg-info-muted text-info-muted-foreground",
  "interview done": "bg-info-muted text-info-muted-foreground",
  "trial scheduled": "bg-purple-muted text-purple-muted-foreground",
  "trial completed": "bg-purple-muted text-purple-muted-foreground",
  won: "bg-success-muted text-success-muted-foreground",
  closed: "bg-success-muted text-success-muted-foreground",
  lost: "bg-destructive/10 text-destructive",
  "on hold": "bg-warning-muted text-warning-muted-foreground",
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
    const stage = stages.find((s) => s.name === stageName);
    const lower = stageName.toLowerCase();
    const cat = (stage?.category || "").toLowerCase();
    // Detect by category first (preferred), fall back to name match
    if (cat === "lost" || lower === "lost") {
      setPendingStage(stageName);
      setReasonType("lost");
      setOpen(false);
      return;
    }
    if (cat === "hold" || cat === "on_hold" || lower === "on hold" || lower.includes("hold")) {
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
