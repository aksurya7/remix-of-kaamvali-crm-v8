import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useServiceCategories } from "@/hooks/useServiceCategories";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Progress } from "@/components/ui/progress";
import {
  Loader2, Search, ChevronDown, ChevronUp, UserCheck, MapPin, IndianRupee,
  Briefcase, Eye, Share2, Star, CheckCircle2, XCircle, SlidersHorizontal,
  MessageCircle, Link2, Mail, StickyNote, ShieldAlert, Settings2,
  Languages, Clock
} from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

interface MatchRequirement {
  id: string;
  client_id: string;
  service_type: string;
  location: string;
  budget_min: number;
  budget_max: number;
  hours_needed: string;
  work_type: string;
  skills?: Record<string, string[]>;
}

interface MatchBreakdown {
  location: number;
  skills: number;
  salary: number;
  experience: number;
  language: number;
}

interface MatchResult {
  maid: any;
  totalScore: number;
  breakdown: MatchBreakdown;
}

interface Filters {
  location: string;
  workType: string;
  salaryMin: string;
  salaryMax: string;
  service: string;
  minExperience: string;
}

interface ExclusionSettings {
  excludeRejected: boolean;
  rejectedDays: number;
  excludeShared: boolean;
  excludePreviouslyWorked: boolean;
  excludeBlacklisted: boolean;
}

interface Props {
  requirement: MatchRequirement;
  clientId: string;
}

const DEFAULT_VISIBLE = 5;
const LOAD_MORE_OPTIONS = [10, 20, 50];

// Weights for scoring
const WEIGHTS = { location: 0.25, skills: 0.35, salary: 0.25, experience: 0.08, language: 0.07 };

export default function MatchEngine({ requirement, clientId }: Props) {
  const [allResults, setAllResults] = useState<MatchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [visibleCount, setVisibleCount] = useState(DEFAULT_VISIBLE);
  const [showFilters, setShowFilters] = useState(false);
  const [showExclusions, setShowExclusions] = useState(false);
  const { labelMap, iconMap } = useServiceCategories();

  const [exclusions, setExclusions] = useState<ExclusionSettings>({
    excludeRejected: true,
    rejectedDays: 30,
    excludeShared: false,
    excludePreviouslyWorked: false,
    excludeBlacklisted: true,
  });

  const [existingShares, setExistingShares] = useState<Record<string, string[]>>({});

  // Note dialog
  const [noteDialogOpen, setNoteDialogOpen] = useState(false);
  const [noteTargetMaidId, setNoteTargetMaidId] = useState("");
  const [noteText, setNoteText] = useState("");
  const [noteSaving, setNoteSaving] = useState(false);

  // Breakdown dialog
  const [breakdownResult, setBreakdownResult] = useState<MatchResult | null>(null);

  // Client languages for language scoring
  const [clientLanguages, setClientLanguages] = useState<string[]>([]);

  const [filters, setFilters] = useState<Filters>({
    location: requirement.location || "",
    workType: requirement.work_type || "",
    salaryMin: requirement.budget_min?.toString() || "",
    salaryMax: requirement.budget_max?.toString() || "",
    service: requirement.service_type || "",
    minExperience: "",
  });

  useEffect(() => {
    // Fetch client info for language matching
    (async () => {
      const { data } = await supabase.from("clients").select("languages").eq("id", clientId).maybeSingle();
      if (data && Array.isArray((data as any).languages)) setClientLanguages((data as any).languages);
    })();
    runMatch();
  }, []); // eslint-disable-line

  const runMatch = async () => {
    setLoading(true);
    setHasSearched(true);
    setVisibleCount(DEFAULT_VISIBLE);

    try {
      // Always fetch fresh data — no caching
      const [sharesRes, maidsRes, assignmentsRes, contractsRes] = await Promise.all([
        supabase.from("profile_shares").select("maid_id, status, created_at").eq("client_id", clientId),
        supabase.from("maids").select("*").eq("status", "active").is("deleted_at", null),
        supabase.from("client_maid_assignments").select("maid_id, status").eq("client_id", clientId),
        supabase.from("contracts").select("maid_id, status").eq("client_id", clientId),
      ]);

      const shareData = sharesRes.data || [];
      const maids = maidsRes.data || [];
      const assignments = assignmentsRes.data || [];
      const contracts = contractsRes.data || [];

      // Build shares map
      const sharesMap: Record<string, string[]> = {};
      shareData.forEach((s) => {
        if (!sharesMap[s.maid_id]) sharesMap[s.maid_id] = [];
        sharesMap[s.maid_id].push(s.status || "shared");
      });
      setExistingShares(sharesMap);

      // Build exclusion sets
      const excludeIds = new Set<string>();

      // Rejected maids (within X days)
      if (exclusions.excludeRejected) {
        const cutoff = new Date();
        cutoff.setDate(cutoff.getDate() - exclusions.rejectedDays);
        shareData.forEach((s) => {
          if (s.status === "rejected" && new Date(s.created_at) >= cutoff) {
            excludeIds.add(s.maid_id);
          }
        });
      }

      // Already shared maids
      if (exclusions.excludeShared) {
        shareData.forEach((s) => {
          if (s.status === "shared") excludeIds.add(s.maid_id);
        });
      }

      // Previously worked (had active/completed contract or assignment)
      if (exclusions.excludePreviouslyWorked) {
        assignments.forEach((a) => excludeIds.add(a.maid_id));
        contracts.forEach((c) => {
          if (c.status === "completed" || c.status === "active") excludeIds.add(c.maid_id);
        });
      }

      // Blacklisted (status = inactive treated as blacklisted for now)
      if (exclusions.excludeBlacklisted) {
        // Already filtered by status=active in query, but also check assignments with blacklisted status
      }

      // STEP 1: Hard filters
      const filtered = maids.filter((m) => {
        if (excludeIds.has(m.id)) return false;

        // Service match (hard)
        const maidServices: string[] = m.services || [];
        if (!maidServices.includes(requirement.service_type)) return false;

        // Working hours (hard) — maid must offer >= required hours
        if (requirement.hours_needed && m.work_hours) {
          const reqHrs = parseFloat(requirement.hours_needed);
          const maidHrs = parseFloat(m.work_hours);
          if (!isNaN(reqHrs) && !isNaN(maidHrs) && maidHrs < reqHrs) return false;
        }

        // Location (hard — at least partial match)
        if (requirement.location && m.work_area) {
          const reqLoc = requirement.location.toLowerCase().trim();
          const maidLoc = m.work_area.toLowerCase().trim();
          const reqWords = reqLoc.split(/[\s,]+/).filter(Boolean);
          const maidWords = maidLoc.split(/[\s,]+/).filter(Boolean);
          const hasOverlap = reqWords.some((w) =>
            maidWords.some((mw) => mw.includes(w) || w.includes(mw))
          );
          if (!hasOverlap && !maidLoc.includes(reqLoc) && !reqLoc.includes(maidLoc)) return false;
        }

        return true;
      });

      // STEP 2: Soft scoring
      const scored: MatchResult[] = filtered.map((m) => {
        const breakdown: MatchBreakdown = {
          location: scoreLocation(m, requirement),
          skills: scoreSkills(m, requirement),
          salary: scoreSalary(m, requirement),
          experience: scoreExperience(m),
          language: scoreLanguage(m, clientLanguages),
        };
        const totalScore = Math.round(
          breakdown.location * WEIGHTS.location +
          breakdown.skills * WEIGHTS.skills +
          breakdown.salary * WEIGHTS.salary +
          breakdown.experience * WEIGHTS.experience +
          breakdown.language * WEIGHTS.language
        );
        return { maid: m, totalScore, breakdown };
      });

      scored.sort((a, b) => b.totalScore - a.totalScore);
      setAllResults(scored);
    } catch (err) {
      console.error("Match error:", err);
      setAllResults([]);
    } finally {
      setLoading(false);
    }
  };

  // Client-side filters on top of scored results
  const results = useMemo(() => {
    return allResults.filter((r) => {
      const m = r.maid;
      if (filters.location) {
        const fl = filters.location.toLowerCase();
        const ml = (m.work_area || "").toLowerCase();
        if (!ml.includes(fl) && !fl.includes(ml)) return false;
      }
      if (filters.workType && m.work_type !== filters.workType) return false;
      if (filters.salaryMin && m.salary_expectation && m.salary_expectation < parseInt(filters.salaryMin)) return false;
      if (filters.salaryMax && m.salary_expectation && m.salary_expectation > parseInt(filters.salaryMax)) return false;
      if (filters.service) {
        const services: string[] = m.services || [];
        if (!services.includes(filters.service)) return false;
      }
      if (filters.minExperience && m.experience_years != null) {
        if (m.experience_years < parseInt(filters.minExperience)) return false;
      }
      return true;
    });
  }, [allResults, filters]);

  // Duplicate-safe shortlist
  const handleShortlist = async (maidId: string) => {
    const statuses = existingShares[maidId] || [];
    if (statuses.includes("shortlisted")) {
      toast.error("Already shortlisted for this client");
      return;
    }
    const { error } = await supabase.from("profile_shares").insert({
      client_id: clientId, maid_id: maidId, status: "shortlisted",
    });
    if (!error) {
      setExistingShares(prev => ({
        ...prev,
        [maidId]: [...(prev[maidId] || []), "shortlisted"],
      }));
      toast.success("Maid shortlisted");
    } else {
      toast.error("Failed to shortlist");
    }
  };

  // Share handler
  const handleShare = async (maidId: string, method: "whatsapp" | "copy" | "email") => {
    const statuses = existingShares[maidId] || [];
    const shareUrl = `${window.location.origin}/share/maid/${maidId}`;

    if (!statuses.includes("shared")) {
      const { error } = await supabase.from("profile_shares").insert({
        client_id: clientId, maid_id: maidId, status: "shared",
      });
      if (error) { toast.error("Failed to share"); return; }
      setExistingShares(prev => ({
        ...prev,
        [maidId]: [...(prev[maidId] || []), "shared"],
      }));
    }

    if (method === "whatsapp") {
      window.open(`https://wa.me/?text=${encodeURIComponent(shareUrl)}`, "_blank");
      toast.success("Opening WhatsApp");
    } else if (method === "copy") {
      await navigator.clipboard.writeText(shareUrl);
      toast.success("Link copied to clipboard");
    } else if (method === "email") {
      window.open(`mailto:?subject=Maid Profile&body=${encodeURIComponent(shareUrl)}`, "_blank");
      toast.success("Opening email");
    }
  };

  // Note handler
  const openNoteDialog = (maidId: string) => {
    setNoteTargetMaidId(maidId);
    setNoteText("");
    setNoteDialogOpen(true);
  };

  const saveNote = async () => {
    if (!noteText.trim()) { toast.error("Please enter a note"); return; }
    setNoteSaving(true);

    const { data: existing } = await supabase.from("profile_shares")
      .select("id, notes")
      .eq("client_id", clientId)
      .eq("maid_id", noteTargetMaidId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existing) {
      const prevNotes = existing.notes || "";
      const timestamp = new Date().toLocaleString();
      const updatedNotes = prevNotes
        ? `${prevNotes}\n[${timestamp}] ${noteText}`
        : `[${timestamp}] ${noteText}`;
      await supabase.from("profile_shares").update({ notes: updatedNotes }).eq("id", existing.id);
    } else {
      const timestamp = new Date().toLocaleString();
      await supabase.from("profile_shares").insert({
        client_id: clientId,
        maid_id: noteTargetMaidId,
        status: "shared",
        notes: `[${timestamp}] ${noteText}`,
      });
    }

    toast.success("Note saved");
    setNoteDialogOpen(false);
    setNoteSaving(false);
  };

  const clearFilters = () => {
    setFilters({
      location: requirement.location || "",
      workType: requirement.work_type || "",
      salaryMin: requirement.budget_min?.toString() || "",
      salaryMax: requirement.budget_max?.toString() || "",
      service: requirement.service_type || "",
      minExperience: "",
    });
  };

  return (
    <div className="space-y-3">
      {/* Controls bar */}
      <div className="flex flex-wrap items-center gap-3 p-3 rounded-lg border border-border bg-muted/30">
        <Button onClick={runMatch} disabled={loading} size="sm" className="gap-1.5">
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
          Find Matches
        </Button>
        <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setShowFilters(!showFilters)}>
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Filters {showFilters ? "▲" : "▼"}
        </Button>
        <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setShowExclusions(!showExclusions)}>
          <ShieldAlert className="h-3.5 w-3.5" />
          Exclusions {showExclusions ? "▲" : "▼"}
        </Button>
        {hasSearched && !loading && (
          <span className="text-xs text-muted-foreground ml-auto">
            {results.length} match{results.length !== 1 ? "es" : ""}
          </span>
        )}
      </div>

      {/* Exclusion Controls */}
      {showExclusions && (
        <Card className="border-orange-200 dark:border-orange-800">
          <CardContent className="p-3 space-y-3">
            <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <Settings2 className="h-3.5 w-3.5" /> Admin Exclusion Rules
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex items-center justify-between gap-2 p-2 rounded-md bg-muted/50">
                <div>
                  <Label className="text-xs font-medium">Exclude Rejected</Label>
                  <p className="text-[10px] text-muted-foreground">Hide maids rejected in last N days</p>
                </div>
                <div className="flex items-center gap-2">
                  <Select
                    value={exclusions.rejectedDays.toString()}
                    onValueChange={(v) => setExclusions(prev => ({ ...prev, rejectedDays: parseInt(v) }))}
                    disabled={!exclusions.excludeRejected}
                  >
                    <SelectTrigger className="h-7 w-20 text-[10px]"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="30">30 days</SelectItem>
                      <SelectItem value="60">60 days</SelectItem>
                      <SelectItem value="90">90 days</SelectItem>
                      <SelectItem value="365">1 year</SelectItem>
                    </SelectContent>
                  </Select>
                  <Switch
                    checked={exclusions.excludeRejected}
                    onCheckedChange={(v) => setExclusions(prev => ({ ...prev, excludeRejected: v }))}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 p-2 rounded-md bg-muted/50">
                <div>
                  <Label className="text-xs font-medium">Exclude Already Shared</Label>
                  <p className="text-[10px] text-muted-foreground">Hide maids already shared with this client</p>
                </div>
                <Switch
                  checked={exclusions.excludeShared}
                  onCheckedChange={(v) => setExclusions(prev => ({ ...prev, excludeShared: v }))}
                />
              </div>

              <div className="flex items-center justify-between gap-2 p-2 rounded-md bg-muted/50">
                <div>
                  <Label className="text-xs font-medium">Exclude Previously Worked</Label>
                  <p className="text-[10px] text-muted-foreground">Hide maids who had contracts with this client</p>
                </div>
                <Switch
                  checked={exclusions.excludePreviouslyWorked}
                  onCheckedChange={(v) => setExclusions(prev => ({ ...prev, excludePreviouslyWorked: v }))}
                />
              </div>

              <div className="flex items-center justify-between gap-2 p-2 rounded-md bg-muted/50">
                <div>
                  <Label className="text-xs font-medium">Exclude Blacklisted</Label>
                  <p className="text-[10px] text-muted-foreground">Hide inactive/blacklisted maids</p>
                </div>
                <Switch
                  checked={exclusions.excludeBlacklisted}
                  onCheckedChange={(v) => setExclusions(prev => ({ ...prev, excludeBlacklisted: v }))}
                />
              </div>
            </div>
            <Button size="sm" variant="secondary" className="text-xs" onClick={runMatch}>
              Apply & Re-match
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Filter Panel */}
      {showFilters && (
        <Card>
          <CardContent className="p-3">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              <div>
                <Label className="text-xs">Location</Label>
                <Input placeholder="e.g. Andheri" value={filters.location} onChange={(e) => setFilters({ ...filters, location: e.target.value })} className="h-8 text-xs" />
              </div>
              <div>
                <Label className="text-xs">Work Type</Label>
                <Select value={filters.workType} onValueChange={(v) => setFilters({ ...filters, workType: v === "all" ? "" : v })}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Any" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Any</SelectItem>
                    <SelectItem value="full_time">Full Time</SelectItem>
                    <SelectItem value="part_time">Part Time</SelectItem>
                    <SelectItem value="live_in">Live In</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Min Salary</Label>
                <Input type="number" placeholder="₹ Min" value={filters.salaryMin} onChange={(e) => setFilters({ ...filters, salaryMin: e.target.value })} className="h-8 text-xs" />
              </div>
              <div>
                <Label className="text-xs">Max Salary</Label>
                <Input type="number" placeholder="₹ Max" value={filters.salaryMax} onChange={(e) => setFilters({ ...filters, salaryMax: e.target.value })} className="h-8 text-xs" />
              </div>
              <div>
                <Label className="text-xs">Min Experience</Label>
                <Input type="number" placeholder="Years" value={filters.minExperience} onChange={(e) => setFilters({ ...filters, minExperience: e.target.value })} className="h-8 text-xs" />
              </div>
              <div className="flex items-end">
                <Button variant="ghost" size="sm" onClick={clearFilters} className="text-xs h-8">Reset</Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Results */}
      {hasSearched && !loading && (
        <div className="space-y-2">
          {results.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">No matching maids found.</p>
          ) : (
            <>
              {results.slice(0, visibleCount).map((r) => (
                <MatchCard
                  key={r.maid.id}
                  result={r}
                  labelMap={labelMap}
                  iconMap={iconMap}
                  existingStatuses={existingShares[r.maid.id] || []}
                  onShortlist={() => handleShortlist(r.maid.id)}
                  onShare={(method) => handleShare(r.maid.id, method)}
                  onAddNote={() => openNoteDialog(r.maid.id)}
                  onShowBreakdown={() => setBreakdownResult(r)}
                />
              ))}
              {visibleCount < results.length && (
                <div className="flex items-center gap-2 justify-center pt-1">
                  {LOAD_MORE_OPTIONS.filter((n) => n > visibleCount).map((n) => (
                    <Button
                      key={n}
                      variant="outline"
                      size="sm"
                      className="text-xs gap-1"
                      onClick={() => setVisibleCount(n)}
                    >
                      Show {Math.min(n, results.length)}
                    </Button>
                  ))}
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-xs gap-1"
                    onClick={() => setVisibleCount(results.length)}
                  >
                    Show All ({results.length})
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Note Dialog */}
      <Dialog open={noteDialogOpen} onOpenChange={setNoteDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm">Add Note</DialogTitle>
          </DialogHeader>
          <Textarea
            placeholder="Enter your note..."
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            rows={3}
            className="text-sm"
          />
          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={() => setNoteDialogOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={saveNote} disabled={noteSaving}>
              {noteSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null}
              Save Note
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Breakdown Dialog */}
      <Dialog open={!!breakdownResult} onOpenChange={() => setBreakdownResult(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm">Match Breakdown — {breakdownResult?.maid.name}</DialogTitle>
          </DialogHeader>
          {breakdownResult && (
            <div className="space-y-3">
              <div className="text-center">
                <span className={`text-3xl font-bold ${
                  breakdownResult.totalScore >= 80 ? "text-green-600" :
                  breakdownResult.totalScore >= 50 ? "text-yellow-600" : "text-red-500"
                }`}>
                  {breakdownResult.totalScore}%
                </span>
                <p className="text-xs text-muted-foreground">Overall Match Score</p>
              </div>
              <div className="space-y-2">
                <BreakdownRow icon={<MapPin className="h-3.5 w-3.5" />} label="Location" value={breakdownResult.breakdown.location} weight={WEIGHTS.location} />
                <BreakdownRow icon={<Star className="h-3.5 w-3.5" />} label="Skills" value={breakdownResult.breakdown.skills} weight={WEIGHTS.skills} />
                <BreakdownRow icon={<IndianRupee className="h-3.5 w-3.5" />} label="Salary" value={breakdownResult.breakdown.salary} weight={WEIGHTS.salary} />
                <BreakdownRow icon={<Briefcase className="h-3.5 w-3.5" />} label="Experience" value={breakdownResult.breakdown.experience} weight={WEIGHTS.experience} />
                <BreakdownRow icon={<Languages className="h-3.5 w-3.5" />} label="Language" value={breakdownResult.breakdown.language} weight={WEIGHTS.language} />
              </div>
              <div className="text-[10px] text-muted-foreground text-center pt-1 border-t">
                Weights: Location {WEIGHTS.location * 100}% · Skills {WEIGHTS.skills * 100}% · Salary {WEIGHTS.salary * 100}% · Experience {WEIGHTS.experience * 100}% · Language {WEIGHTS.language * 100}%
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// --- Scoring Functions ---

function scoreLocation(maid: any, req: MatchRequirement): number {
  if (!req.location || !maid.work_area) return 50;
  const reqLoc = req.location.toLowerCase().trim();
  const maidLoc = maid.work_area.toLowerCase().trim();
  if (maidLoc === reqLoc) return 100;
  if (maidLoc.includes(reqLoc) || reqLoc.includes(maidLoc)) return 75;
  const reqWords = reqLoc.split(/[\s,]+/).filter(Boolean);
  const maidWords = maidLoc.split(/[\s,]+/).filter(Boolean);
  const overlap = reqWords.filter((w) => maidWords.some((mw) => mw.includes(w) || w.includes(mw)));
  if (overlap.length > 0) return 50;
  return 0;
}

function scoreSkills(maid: any, req: MatchRequirement): number {
  const reqSkills = req.skills || {};
  const serviceSkills = reqSkills[req.service_type] || [];
  if (serviceSkills.length === 0) return 80;
  const maidSkills: Record<string, any> = typeof maid.skills === "object" && maid.skills ? maid.skills : {};
  const maidServiceSkills: string[] = (maidSkills[req.service_type] as string[]) || [];
  if (maidServiceSkills.length === 0) return 20;
  const matched = serviceSkills.filter((s: string) =>
    maidServiceSkills.some((ms) => ms.toLowerCase() === s.toLowerCase())
  );
  return Math.round((matched.length / serviceSkills.length) * 100);
}

function scoreSalary(maid: any, req: MatchRequirement): number {
  const salary = maid.salary_expectation;
  if (!salary || (!req.budget_min && !req.budget_max)) return 70;
  const min = req.budget_min || 0;
  const max = req.budget_max || Infinity;
  if (salary >= min && salary <= max) return 100;
  if (max && max !== Infinity && salary > max) {
    const overPercent = ((salary - max) / max) * 100;
    if (overPercent <= 10) return 70;
    if (overPercent <= 25) return 40;
    return 10;
  }
  if (salary < min) return 90;
  return 50;
}

function scoreExperience(maid: any): number {
  const exp = maid.experience_years;
  if (exp == null) return 50;
  if (exp >= 5) return 100;
  if (exp >= 3) return 80;
  if (exp >= 1) return 60;
  return 30;
}

function scoreLanguage(maid: any, clientLanguages: string[]): number {
  if (!clientLanguages || clientLanguages.length === 0) return 70; // neutral
  const maidLangs: string[] = maid.languages || [];
  if (maidLangs.length === 0) return 30;
  const matched = clientLanguages.filter((cl) =>
    maidLangs.some((ml) => ml.toLowerCase() === cl.toLowerCase())
  );
  if (matched.length === 0) return 20;
  return Math.round((matched.length / clientLanguages.length) * 100);
}

// --- UI Components ---

function BreakdownRow({ icon, label, value, weight }: { icon: React.ReactNode; label: string; value: number; weight: number }) {
  const color = value >= 70 ? "text-green-600" : value >= 50 ? "text-yellow-600" : "text-red-500";
  const weighted = Math.round(value * weight);
  return (
    <div className="flex items-center gap-2">
      <span className="text-muted-foreground">{icon}</span>
      <span className="text-xs font-medium w-20">{label}</span>
      <Progress value={value} className="flex-1 h-2" />
      <span className={`text-xs font-mono w-10 text-right ${color}`}>{value}%</span>
      <span className="text-[10px] text-muted-foreground w-8 text-right">+{weighted}</span>
    </div>
  );
}

function MatchCard({
  result, labelMap, iconMap, existingStatuses, onShortlist, onShare, onAddNote, onShowBreakdown,
}: {
  result: MatchResult;
  labelMap: Record<string, string>;
  iconMap: Record<string, string>;
  existingStatuses: string[];
  onShortlist: () => void;
  onShare: (method: "whatsapp" | "copy" | "email") => void;
  onAddNote: () => void;
  onShowBreakdown: () => void;
}) {
  const { maid, totalScore, breakdown } = result;
  const isShortlisted = existingStatuses.includes("shortlisted");
  const isShared = existingStatuses.includes("shared");
  const scoreColor =
    totalScore >= 80 ? "text-green-600" : totalScore >= 50 ? "text-yellow-600" : "text-red-500";
  const scoreBg =
    totalScore >= 80 ? "bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800" :
    totalScore >= 50 ? "bg-yellow-50 border-yellow-200 dark:bg-yellow-900/20 dark:border-yellow-800" :
    "bg-red-50 border-red-200 dark:bg-red-900/20 dark:border-red-800";

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-3">
        <div className="flex items-start gap-3">
          {/* Photo */}
          <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center overflow-hidden shrink-0">
            {maid.photo_url ? (
              <img src={maid.photo_url} alt={maid.name} className="h-full w-full object-cover" />
            ) : (
              <UserCheck className="h-5 w-5 text-muted-foreground" />
            )}
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <Link to={`/maid/${maid.id}`} className="font-medium text-sm hover:underline text-foreground">
                  {maid.name}
                </Link>
                {maid.maid_id && (
                  <span className="text-[10px] text-muted-foreground">{maid.maid_id}</span>
                )}
                {isShortlisted && <Badge className="text-[9px] px-1.5 py-0 bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400">⭐ Shortlisted</Badge>}
                {isShared && <Badge className="text-[9px] px-1.5 py-0 bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">📤 Shared</Badge>}
              </div>
              <button
                onClick={onShowBreakdown}
                className={`text-sm font-bold px-2 py-0.5 rounded border ${scoreBg} ${scoreColor} cursor-pointer hover:opacity-80 transition-opacity`}
                title="Click for detailed breakdown"
              >
                {totalScore}%
              </button>
            </div>

            <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1 text-xs text-muted-foreground">
              <span className="flex items-center gap-1"><MapPin className="h-3 w-3" /> {maid.work_area}</span>
              {maid.salary_expectation && (
                <span className="flex items-center gap-1"><IndianRupee className="h-3 w-3" /> ₹{maid.salary_expectation.toLocaleString()}</span>
              )}
              {maid.experience_years != null && (
                <span className="flex items-center gap-1"><Briefcase className="h-3 w-3" /> {maid.experience_years}y exp</span>
              )}
              {maid.languages?.length > 0 && (
                <span className="flex items-center gap-1"><Languages className="h-3 w-3" /> {maid.languages.slice(0, 3).join(", ")}</span>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5 mt-1.5">
              <ScoreIndicator label="Location" value={breakdown.location} />
              <ScoreIndicator label="Salary" value={breakdown.salary} />
              <ScoreIndicator label="Skills" value={breakdown.skills} />
              <ScoreIndicator label="Exp" value={breakdown.experience} />
              <ScoreIndicator label="Lang" value={breakdown.language} />
            </div>

            <div className="flex flex-wrap gap-1 mt-1.5">
              {(maid.services || []).map((s: string) => (
                <Badge key={s} variant="secondary" className="text-[10px] px-1.5 py-0">
                  {iconMap[s] || "🔧"} {labelMap[s] || s}
                </Badge>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-1 shrink-0">
            <Link to={`/maid/${maid.id}`}>
              <Button variant="ghost" size="icon" className="h-8 w-8" title="View Profile">
                <Eye className="h-4 w-4" />
              </Button>
            </Link>

            <Popover>
              <PopoverTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8" title="Share Profile">
                  <Share2 className="h-4 w-4" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-40 p-1" align="end">
                <button className="w-full flex items-center gap-2 px-2 py-1.5 text-xs rounded hover:bg-muted" onClick={() => onShare("whatsapp")}>
                  <MessageCircle className="h-3.5 w-3.5 text-green-600" /> WhatsApp
                </button>
                <button className="w-full flex items-center gap-2 px-2 py-1.5 text-xs rounded hover:bg-muted" onClick={() => onShare("copy")}>
                  <Link2 className="h-3.5 w-3.5" /> Copy Link
                </button>
                <button className="w-full flex items-center gap-2 px-2 py-1.5 text-xs rounded hover:bg-muted" onClick={() => onShare("email")}>
                  <Mail className="h-3.5 w-3.5 text-blue-600" /> Email
                </button>
              </PopoverContent>
            </Popover>

            <Button
              variant={isShortlisted ? "default" : "ghost"}
              size="icon" className="h-8 w-8"
              title={isShortlisted ? "Already Shortlisted" : "Shortlist"}
              onClick={onShortlist}
              disabled={isShortlisted}
            >
              <Star className={`h-4 w-4 ${isShortlisted ? "fill-current" : ""}`} />
            </Button>

            <Button variant="ghost" size="icon" className="h-8 w-8" title="Add Note" onClick={onAddNote}>
              <StickyNote className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function ScoreIndicator({ label, value }: { label: string; value: number }) {
  const isGood = value >= 70;
  return (
    <span className={`inline-flex items-center gap-0.5 text-[10px] ${isGood ? "text-green-600" : "text-red-500"}`}>
      {isGood ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
      {label}
    </span>
  );
}
