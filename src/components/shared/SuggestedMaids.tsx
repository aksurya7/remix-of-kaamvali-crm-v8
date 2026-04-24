import { useState, useMemo } from "react";
import { useSuggestedMatches, type SuggestedMatch } from "@/hooks/useSuggestedMatches";
import { useServiceCategories } from "@/hooks/useServiceCategories";
import { getScoreLabel } from "@/lib/matchScoring";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Loader2, RefreshCw, Share2, Eye, MapPin, IndianRupee, Briefcase, Sparkles,
  UserCheck, CheckCircle2, XCircle, Link2, MessageCircle, Mail, Copy, Check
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
  const [shareDialogMaid, setShareDialogMaid] = useState<SuggestedMatch | null>(null);
  const [sharingId, setSharingId] = useState<string | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);

  const filtered = useMemo(() => {
    if (filter === "excellent") return suggestions.filter(s => s.score >= 80);
    if (filter === "good") return suggestions.filter(s => s.score >= 60);
    return suggestions;
  }, [suggestions, filter]);

  const handleRefresh = () => {
    runAutoMatch(requirement);
  };

  // Creates DB entry first, then opens share dialog
  const openShareDialog = async (suggestion: SuggestedMatch) => {
    if (!suggestion.maid) return;
    const isAlreadyShared = suggestion.status === "shared" || suggestion.status === "already_shared";

    if (!isAlreadyShared) {
      setSharingId(suggestion.maid_id);
      const result = await shareMaid(suggestion.maid_id);
      setSharingId(null);
      if (!result.success) {
        // Even if "already shared", still open dialog for sharing options
        if (result.message !== "Already shared") {
          toast.error(result.message);
          return;
        }
      }
    }

    setLinkCopied(false);
    setShareDialogMaid(suggestion);
  };

  const getShareMessage = (maid: any) => {
    const serviceName = labelMap[maid.services?.[0]] || maid.services?.[0] || "—";
    const salary = maid.salary_expectation ? `₹${maid.salary_expectation.toLocaleString()}` : "—";
    const profileLink = `${window.location.origin}/share/maid/${maid.id}`;

    return `Hi, sharing a maid profile:\n\nName: ${maid.name}\nService: ${serviceName}\nLocation: ${maid.work_area || "—"}\nSalary: ${salary}\n\nView profile: ${profileLink}`;
  };

  const getProfileLink = (maidId: string) => `${window.location.origin}/share/maid/${maidId}`;

  const handleCopyLink = async () => {
    if (!shareDialogMaid?.maid) return;
    await navigator.clipboard.writeText(getProfileLink(shareDialogMaid.maid.id));
    setLinkCopied(true);
    toast.success("Link copied to clipboard");
    setTimeout(() => setLinkCopied(false), 2000);
  };

  const handleWhatsApp = () => {
    if (!shareDialogMaid?.maid) return;
    const msg = getShareMessage(shareDialogMaid.maid);
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank");
    toast.success("Opening WhatsApp");
    setShareDialogMaid(null);
  };

  const handleEmail = () => {
    if (!shareDialogMaid?.maid) return;
    const msg = getShareMessage(shareDialogMaid.maid);
    const subject = `Maid Profile: ${shareDialogMaid.maid.name}`;
    window.open(`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(msg)}`, "_blank");
    toast.success("Opening email");
    setShareDialogMaid(null);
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
          <Button variant="ghost" size="sm" className="h-6 px-2 text-[10px] gap-1" onClick={handleRefresh} disabled={loading}>
            {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
            Refresh
          </Button>
        </div>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-4 gap-2 text-xs text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Finding best matches...
        </div>
      )}

      {!loading && hasRun && suggestions.length === 0 && (
        <p className="text-[11px] text-muted-foreground text-center py-3">No matching maids found. Try adjusting the requirement.</p>
      )}

      {!loading && filtered.length > 0 && (
        <div className="space-y-1.5">
          {filtered.map((s) => (
            <SuggestionCard
              key={s.id}
              suggestion={s}
              labelMap={labelMap}
              iconMap={iconMap}
              onShare={() => openShareDialog(s)}
              isSharing={sharingId === s.maid_id}
            />
          ))}
        </div>
      )}

      {!loading && hasRun && suggestions.length > 0 && filtered.length === 0 && (
        <p className="text-[11px] text-muted-foreground text-center py-2">
          No maids match the "{filter}" filter. <button className="text-primary underline" onClick={() => setFilter("all")}>Show all</button>
        </p>
      )}

      {/* Share Dialog */}
      <Dialog open={!!shareDialogMaid} onOpenChange={(open) => !open && setShareDialogMaid(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Share2 className="h-4 w-4 text-primary" />
              Share Profile
            </DialogTitle>
          </DialogHeader>

          {shareDialogMaid?.maid && (
            <div className="space-y-4">
              {/* Maid info summary */}
              <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 border border-border">
                <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center overflow-hidden shrink-0">
                  {shareDialogMaid.maid.photo_url ? (
                    <img src={shareDialogMaid.maid.photo_url} alt={shareDialogMaid.maid.name} className="h-full w-full object-cover" />
                  ) : (
                    <UserCheck className="h-5 w-5 text-muted-foreground" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-foreground">{shareDialogMaid.maid.name}</p>
                  <div className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <MapPin className="h-3 w-3" /> {shareDialogMaid.maid.work_area}
                    </span>
                    {shareDialogMaid.maid.salary_expectation && (
                      <span className="flex items-center gap-1">
                        <IndianRupee className="h-3 w-3" /> ₹{shareDialogMaid.maid.salary_expectation.toLocaleString()}
                      </span>
                    )}
                  </div>
                </div>
                <div className={`text-center px-2 py-1 rounded border ${
                  shareDialogMaid.score >= 80 ? "bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800" :
                  shareDialogMaid.score >= 60 ? "bg-yellow-50 border-yellow-200 dark:bg-yellow-900/20 dark:border-yellow-800" :
                  "bg-red-50 border-red-200 dark:bg-red-900/20 dark:border-red-800"
                }`}>
                  <div className={`text-sm font-bold ${
                    shareDialogMaid.score >= 80 ? "text-green-600" : shareDialogMaid.score >= 60 ? "text-yellow-600" : "text-red-500"
                  }`}>{shareDialogMaid.score}%</div>
                </div>
              </div>

              {/* Profile link */}
              <div className="flex items-center gap-2 rounded-md border border-border bg-muted/30 px-3 py-2">
                <Link2 className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="text-xs text-muted-foreground truncate flex-1">{getProfileLink(shareDialogMaid.maid.id)}</span>
                <Button variant="ghost" size="sm" className="h-7 px-2 text-xs gap-1 shrink-0" onClick={handleCopyLink}>
                  {linkCopied ? <Check className="h-3.5 w-3.5 text-green-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {linkCopied ? "Copied!" : "Copy"}
                </Button>
              </div>

              {/* Share options */}
              <div className="grid grid-cols-1 gap-2">
                <Button
                  variant="outline"
                  className="h-12 justify-start gap-3 text-sm"
                  onClick={handleWhatsApp}
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-green-100 dark:bg-green-900/30">
                    <MessageCircle className="h-4 w-4 text-green-600" />
                  </div>
                  <div className="text-left">
                    <p className="font-medium text-foreground">WhatsApp</p>
                    <p className="text-[10px] text-muted-foreground">Share with prefilled message</p>
                  </div>
                </Button>

                <Button
                  variant="outline"
                  className="h-12 justify-start gap-3 text-sm"
                  onClick={handleEmail}
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-900/30">
                    <Mail className="h-4 w-4 text-blue-600" />
                  </div>
                  <div className="text-left">
                    <p className="font-medium text-foreground">Email</p>
                    <p className="text-[10px] text-muted-foreground">Open email with profile details</p>
                  </div>
                </Button>

                <Button
                  variant="outline"
                  className="h-12 justify-start gap-3 text-sm"
                  onClick={() => { handleCopyLink(); }}
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted">
                    <Link2 className="h-4 w-4 text-foreground" />
                  </div>
                  <div className="text-left">
                    <p className="font-medium text-foreground">Copy Link</p>
                    <p className="text-[10px] text-muted-foreground">Copy profile link to clipboard</p>
                  </div>
                </Button>
              </div>

              {/* Message preview */}
              <div className="space-y-1">
                <p className="text-[10px] font-medium text-muted-foreground">Message Preview</p>
                <pre className="text-[11px] text-foreground bg-muted/50 rounded-md p-3 whitespace-pre-wrap border border-border font-sans leading-relaxed">
                  {getShareMessage(shareDialogMaid.maid)}
                </pre>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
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
      <div className="h-9 w-9 rounded-full bg-muted flex items-center justify-center overflow-hidden shrink-0">
        {maid.photo_url ? (
          <img src={maid.photo_url} alt={maid.name} className="h-full w-full object-cover" />
        ) : (
          <UserCheck className="h-4 w-4 text-muted-foreground" />
        )}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <Link to={`/maid/${maid.id}`} className="text-xs font-medium hover:underline text-foreground truncate">
            {(maid as any).worker_type === "couple" && (maid as any).partner_name
              ? `${maid.name} + ${(maid as any).partner_name}`
              : maid.name}
          </Link>
          {(maid as any).worker_type === "couple" && <Badge variant="secondary" className="text-[8px] px-1 py-0">COUPLE</Badge>}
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
        <div className="flex gap-1.5 mt-0.5">
          <MiniScore label="Loc" value={breakdown.location} />
          <MiniScore label="Skill" value={breakdown.skills} />
          <MiniScore label="Sal" value={breakdown.salary} />
        </div>
      </div>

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
          title={isShared ? "Share Again" : "Share Profile"}
          onClick={onShare}
          disabled={isSharing}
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
