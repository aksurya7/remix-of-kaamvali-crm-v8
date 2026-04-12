import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useServiceCategories } from "@/hooks/useServiceCategories";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Loader2, Search, ChevronDown, UserCheck, MapPin, IndianRupee, Briefcase, Star, Eye } from "lucide-react";
import { Link } from "react-router-dom";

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

interface MatchResult {
  maid: any;
  totalScore: number;
  breakdown: {
    location: number;
    skills: number;
    salary: number;
  };
}

interface Props {
  requirement: MatchRequirement;
  clientId: string;
}

const PAGE_SIZE = 5;

export default function MatchEngine({ requirement, clientId }: Props) {
  const [results, setResults] = useState<MatchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [excludeRejected, setExcludeRejected] = useState(true);
  const [excludeAssigned, setExcludeAssigned] = useState(true);
  const { labelMap, iconMap } = useServiceCategories();

  // Auto-run match on mount
  useEffect(() => {
    runMatch();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const runMatch = async () => {
    setLoading(true);
    setHasSearched(true);
    setVisibleCount(PAGE_SIZE);

    try {
      // 1. Fetch all active maids from DB (live, no cache)
      const { data: maids, error } = await supabase
        .from("maids")
        .select("*")
        .eq("status", "active")
        .is("deleted_at", null);

      if (error || !maids) {
        setResults([]);
        setLoading(false);
        return;
      }

      // 2. Fetch exclusion lists if needed
      let rejectedMaidIds = new Set<string>();
      let assignedMaidIds = new Set<string>();

      if (excludeRejected) {
        const { data: rejected } = await supabase
          .from("profile_shares")
          .select("maid_id")
          .eq("client_id", clientId)
          .eq("status", "rejected");
        if (rejected) rejectedMaidIds = new Set(rejected.map((r) => r.maid_id));
      }

      if (excludeAssigned) {
        const { data: assigned } = await supabase
          .from("client_maid_assignments")
          .select("maid_id")
          .eq("client_id", clientId)
          .eq("status", "active");
        if (assigned) assignedMaidIds = new Set(assigned.map((a) => a.maid_id));
      }

      // 3. Hard filters
      const filtered = maids.filter((m) => {
        // Exclude rejected / assigned
        if (rejectedMaidIds.has(m.id)) return false;
        if (assignedMaidIds.has(m.id)) return false;

        // Hard filter: service match
        const maidServices: string[] = m.services || [];
        if (!maidServices.includes(requirement.service_type)) return false;

        // Hard filter: working hours match
        if (requirement.hours_needed && m.work_hours) {
          const reqHrs = parseInt(requirement.hours_needed, 10);
          const maidHrs = parseInt(m.work_hours, 10);
          if (!isNaN(reqHrs) && !isNaN(maidHrs) && maidHrs < reqHrs) return false;
        }

        return true;
      });

      // 4. Soft scoring
      const scored: MatchResult[] = filtered.map((m) => {
        const breakdown = {
          location: scoreLocation(m, requirement),
          skills: scoreSkills(m, requirement),
          salary: scoreSalary(m, requirement),
        };
        // Weighted average: location 30%, skills 40%, salary 30%
        const totalScore = Math.round(
          breakdown.location * 0.3 + breakdown.skills * 0.4 + breakdown.salary * 0.3
        );
        return { maid: m, totalScore, breakdown };
      });

      // 5. Sort by score descending
      scored.sort((a, b) => b.totalScore - a.totalScore);

      setResults(scored);
    } catch (err) {
      console.error("Match error:", err);
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-3 mt-3">
      {/* Admin Controls */}
      <div className="flex flex-wrap items-center gap-4 p-3 rounded-lg border border-border bg-muted/30">
        <Button onClick={runMatch} disabled={loading} size="sm" className="gap-1.5">
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
          Find Matches
        </Button>
        <div className="flex items-center gap-2">
          <Switch id="excl-rejected" checked={excludeRejected} onCheckedChange={setExcludeRejected} />
          <Label htmlFor="excl-rejected" className="text-xs">Exclude Rejected</Label>
        </div>
        <div className="flex items-center gap-2">
          <Switch id="excl-assigned" checked={excludeAssigned} onCheckedChange={setExcludeAssigned} />
          <Label htmlFor="excl-assigned" className="text-xs">Exclude Assigned</Label>
        </div>
      </div>

      {/* Results */}
      {hasSearched && !loading && (
        <div className="space-y-2">
          {results.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">No matching maids found for this requirement.</p>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">{results.length} match{results.length !== 1 ? "es" : ""} found</p>
              {results.slice(0, visibleCount).map((r) => (
                <MatchCard key={r.maid.id} result={r} labelMap={labelMap} iconMap={iconMap} />
              ))}
              {visibleCount < results.length && (
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full gap-1.5"
                  onClick={() => setVisibleCount((p) => p + PAGE_SIZE)}
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                  Load more ({results.length - visibleCount} remaining)
                </Button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

// --- Scoring Functions ---

function scoreLocation(maid: any, req: MatchRequirement): number {
  if (!req.location || !maid.work_area) return 50;
  const reqLoc = req.location.toLowerCase().trim();
  const maidLoc = maid.work_area.toLowerCase().trim();
  if (maidLoc === reqLoc) return 100;
  // Partial match: check if one contains the other
  if (maidLoc.includes(reqLoc) || reqLoc.includes(maidLoc)) return 75;
  // Check word overlap
  const reqWords = reqLoc.split(/[\s,]+/).filter(Boolean);
  const maidWords = maidLoc.split(/[\s,]+/).filter(Boolean);
  const overlap = reqWords.filter((w) => maidWords.some((mw) => mw.includes(w) || w.includes(mw)));
  if (overlap.length > 0) return 50;
  return 0;
}

function scoreSkills(maid: any, req: MatchRequirement): number {
  const reqSkills = req.skills || {};
  const serviceSkills = reqSkills[req.service_type] || [];
  if (serviceSkills.length === 0) return 80; // No specific skills required = decent default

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
  if (!salary || (!req.budget_min && !req.budget_max)) return 70; // Unknown = neutral

  const min = req.budget_min || 0;
  const max = req.budget_max || Infinity;

  if (salary >= min && salary <= max) return 100;
  // Slightly over budget
  if (max && salary > max) {
    const overPercent = ((salary - max) / max) * 100;
    if (overPercent <= 10) return 70;
    if (overPercent <= 25) return 40;
    return 10;
  }
  // Under budget (good for client)
  if (salary < min) return 90;
  return 50;
}

// --- Match Card ---

function MatchCard({
  result,
  labelMap,
  iconMap,
}: {
  result: MatchResult;
  labelMap: Record<string, string>;
  iconMap: Record<string, string>;
}) {
  const { maid, totalScore, breakdown } = result;
  const scoreColor =
    totalScore >= 80 ? "text-green-600" : totalScore >= 50 ? "text-yellow-600" : "text-red-500";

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
              <div>
                <Link to={`/maid/${maid.id}`} className="font-medium text-sm hover:underline">
                  {maid.name}
                </Link>
                {maid.maid_id && (
                  <span className="text-[10px] text-muted-foreground ml-1.5">{maid.maid_id}</span>
                )}
              </div>
              <div className={`text-lg font-bold ${scoreColor}`}>{totalScore}%</div>
            </div>

            <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <MapPin className="h-3 w-3" /> {maid.work_area}
              </span>
              {maid.salary_expectation && (
                <span className="flex items-center gap-1">
                  <IndianRupee className="h-3 w-3" /> ₹{maid.salary_expectation.toLocaleString()}
                </span>
              )}
              {maid.experience_years != null && (
                <span className="flex items-center gap-1">
                  <Briefcase className="h-3 w-3" /> {maid.experience_years}y exp
                </span>
              )}
            </div>

            {/* Services badges */}
            <div className="flex flex-wrap gap-1 mt-1.5">
              {(maid.services || []).map((s: string) => (
                <Badge key={s} variant="secondary" className="text-[10px] px-1.5 py-0">
                  {iconMap[s] || "🔧"} {labelMap[s] || s}
                </Badge>
              ))}
            </div>

            {/* Score breakdown */}
            <div className="mt-2 space-y-1">
              <ScoreBar label="Skills" value={breakdown.skills} />
              <ScoreBar label="Location" value={breakdown.location} />
              <ScoreBar label="Salary" value={breakdown.salary} />
            </div>
          </div>

          {/* View button */}
          <Link to={`/maid/${maid.id}`}>
            <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0">
              <Eye className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

function ScoreBar({ label, value }: { label: string; value: number }) {
  const color =
    value >= 80 ? "bg-green-500" : value >= 50 ? "bg-yellow-500" : "bg-red-400";
  return (
    <div className="flex items-center gap-2">
      <span className="text-[10px] w-14 text-muted-foreground">{label}</span>
      <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${value}%` }} />
      </div>
      <span className="text-[10px] font-medium w-8 text-right">{value}%</span>
    </div>
  );
}
