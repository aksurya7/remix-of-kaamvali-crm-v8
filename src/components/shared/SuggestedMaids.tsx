import { useState, useMemo } from "react";
import { useSuggestedMatches, type SuggestedMatch } from "@/hooks/useSuggestedMatches";
import { useServiceCategories } from "@/hooks/useServiceCategories";
import { getScoreLabel } from "@/lib/matchScoring";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Loader2, RefreshCw, Share2, Eye, MapPin, IndianRupee, Briefcase, Sparkles,
  Filter, UserCheck, CheckCircle2, XCircle
} from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

interface Props {
  requirementId: string;
  clientId: string;
  requirement: {
    service_type: string;
    location: string;
    budget_min: number;
    budget_max: number;
    hours_needed: string;
    work_type: string;
    skills?: Record<string, string[]>;
  };
}

type FilterLevel = "all" | "excellent" | "good";

export default function SuggestedMaids({ requirementId, clientId, requirement }: Props) {
  const { suggestions, loading, hasRun, runAutoMatch, shareMaid } = useSuggestedMatches(requirementId, clientId);
  const { labelMap, iconMap } = useServiceCategories();
  const [filter, setFilter] = useState<FilterLevel>("all");
  const [sharingId, setSharingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (filter === "excellent") return suggestions.filter(s => s.score >= 80);
    if (filter === "good") return suggestions.filter(s => s.score >= 60);
    return suggestions;
  }, [suggestions, filter]);

  const handleRefresh = () => {
    runAutoMatch(requirement);
  };

  const handleShare = async (maidId: string) => {
    setSharingId(maidId);
    const result = await shareMaid(maidId);
    if (result.success) {
      toast.success("Profile shared successfully");
    } else {
      toast.error(result.message);
    }
    setSharingId(null);
  };

  // Auto-run on first render if no suggestions exist
  if (!hasRun && !loading && suggestions.length === 0) {
    runAutoMatch(requirement);
  }

  return (
    <div className="mt-3 pt-3 border-t border-dashed">
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          <span className="text-xs font-semibold text-foreground">Suggested Maids</span>
          {suggestions.length > 0 && (
            <Badge variant="secondary" className="text-[9px] h-4 px-1.5">{filtered.length}</Badge>
          )}
        </div>
        <div className="flex items-center gap-1">
          {/* Filter buttons */}
          <div className="flex rounded-md border border-border overflow-hidden">
            {(["all", "good", "excellent"] as FilterLevel[]).map((f) => (
              <button
                key={f}
                className={`px-2 py-0.5 text-[10px] font-medium transition-colors ${
                  filter === f ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:bg-muted"
                }`}
                onClick={() => setFilter(f)}
              >
                {f === "all" ? "All" : f === "good" ? "60%+" : "80%+"}
              </button>
            ))}
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-[10px] gap-1"
            onClick={handleRefresh}
            disabled={loading}
          >
            {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
            Refresh
          </Button>
        </div>
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-4 gap-2 text-xs text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Finding best matches...
        </div>
      )}

      {/* Empty */}
      {!loading && hasRun && suggestions.length === 0 && (
        <p className="text-[11px] text-muted-foreground text-center py-3">
          No matching maids found. Try adjusting the requirement.
        </p>
      )}

      {/* Results */}
      {!loading && filtered.length > 0 && (
        <div className="space-y-1.5">
          {filtered.map((s) => (
            <SuggestionCard
              key={s.id}
              suggestion={s}
              labelMap={labelMap}
              iconMap={iconMap}
              onShare={() => handleShare(s.maid_id)}
              isSharing={sharingId === s.maid_id}
            />
          ))}
        </div>
      )}

      {/* Filtered empty */}
      {!loading && hasRun && suggestions.length > 0 && filtered.length === 0 && (
        <p className="text-[11px] text-muted-foreground text-center py-2">
          No maids match the "{filter}" filter. <button className="text-primary underline" onClick={() => setFilter("all")}>Show all</button>
        </p>
      )}
    </div>
  );
}

function SuggestionCard({
  suggestion,
  labelMap,
  iconMap,
  onShare,
  isSharing,
}: {
  suggestion: SuggestedMatch;
  labelMap: Record<string, string>;
  iconMap: Record<string, string>;
  onShare: () => void;
  isSharing: boolean;
}) {
  const { maid, score, breakdown, status } = suggestion;
  if (!maid) return null;

  const { label: scoreLabel, color: scoreColor } = getScoreLabel(score);
  const isShared = status === "shared" || status === "already_shared";
  const scoreBg =
    score >= 80 ? "bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800" :
    score >= 60 ? "bg-yellow-50 border-yellow-200 dark:bg-yellow-900/20 dark:border-yellow-800" :
    "bg-red-50 border-red-200 dark:bg-red-900/20 dark:border-red-800";
  const scoreTextColor =
    score >= 80 ? "text-green-600" : score >= 60 ? "text-yellow-600" : "text-red-500";

  return (
    <div className="flex items-center gap-2.5 p-2 rounded-lg border border-border bg-card hover:bg-muted/30 transition-colors">
      {/* Photo */}
      <div className="h-9 w-9 rounded-full bg-muted flex items-center justify-center overflow-hidden shrink-0">
        {maid.photo_url ? (
          <img src={maid.photo_url} alt={maid.name} className="h-full w-full object-cover" />
        ) : (
          <UserCheck className="h-4 w-4 text-muted-foreground" />
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <Link to={`/maid/${maid.id}`} className="text-xs font-medium hover:underline text-foreground truncate">
            {maid.name}
          </Link>
          {maid.maid_id && <span className="text-[9px] text-muted-foreground">{maid.maid_id}</span>}
          {isShared && (
            <Badge className="text-[8px] px-1 py-0 bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">Shared</Badge>
          )}
        </div>
        <div className="flex flex-wrap gap-x-2.5 gap-y-0 text-[10px] text-muted-foreground mt-0.5">
          <span className="flex items-center gap-0.5"><MapPin className="h-2.5 w-2.5" /> {maid.work_area}</span>
          {maid.salary_expectation && (
            <span className="flex items-center gap-0.5"><IndianRupee className="h-2.5 w-2.5" /> ₹{(maid.salary_expectation / 1000).toFixed(0)}K</span>
          )}
          {maid.experience_years != null && (
            <span className="flex items-center gap-0.5"><Briefcase className="h-2.5 w-2.5" /> {maid.experience_years}y</span>
          )}
        </div>
        {/* Mini score indicators */}
        <div className="flex gap-1.5 mt-0.5">
          <MiniScore label="Loc" value={breakdown.location} />
          <MiniScore label="Skill" value={breakdown.skills} />
          <MiniScore label="Sal" value={breakdown.salary} />
        </div>
      </div>

      {/* Score badge */}
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <div className={`text-center shrink-0 px-2 py-1 rounded border ${scoreBg}`}>
              <div className={`text-sm font-bold ${scoreTextColor}`}>{score}%</div>
              <div className={`text-[8px] font-medium ${scoreColor} rounded px-1`}>{scoreLabel}</div>
            </div>
          </TooltipTrigger>
          <TooltipContent className="text-xs p-2">
            <div className="space-y-1">
              <div>Location: {breakdown.location}%</div>
              <div>Skills: {breakdown.skills}%</div>
              <div>Salary: {breakdown.salary}%</div>
              <div>Experience: {breakdown.experience}%</div>
              <div>Language: {breakdown.language}%</div>
            </div>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>

      {/* Actions */}
      <div className="flex flex-col gap-0.5 shrink-0">
        <Link to={`/maid/${maid.id}`}>
          <Button variant="ghost" size="icon" className="h-7 w-7" title="View Profile">
            <Eye className="h-3.5 w-3.5" />
          </Button>
        </Link>
        <Button
          variant={isShared ? "secondary" : "outline"}
          size="icon"
          className="h-7 w-7"
          title={isShared ? "Already Shared" : "Share Profile"}
          onClick={onShare}
          disabled={isShared || isSharing}
        >
          {isSharing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Share2 className="h-3.5 w-3.5" />}
        </Button>
      </div>
    </div>
  );
}

function MiniScore({ label, value }: { label: string; value: number }) {
  const isGood = value >= 70;
  return (
    <span className={`inline-flex items-center gap-0.5 text-[9px] ${isGood ? "text-green-600" : "text-muted-foreground"}`}>
      {isGood ? <CheckCircle2 className="h-2.5 w-2.5" /> : <XCircle className="h-2.5 w-2.5" />}
      {label}
    </span>
  );
}
