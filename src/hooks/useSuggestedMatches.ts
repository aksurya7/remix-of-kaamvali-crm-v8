import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  scoreLocation, scoreSkills, scoreSalary, scoreExperience, scoreLanguage,
  computeTotalScore, passesHardFilters, workerTypeBoost,
  type MatchBreakdown, type MatchRequirementInput
} from "@/lib/matchScoring";

export interface SuggestedMatch {
  id: string;
  requirement_id: string;
  maid_id: string;
  score: number;
  breakdown: MatchBreakdown;
  status: string;
  maid?: any; // joined maid data
}

const MAX_SUGGESTIONS = 10;

export function useSuggestedMatches(requirementId: string | null, clientId: string) {
  const [suggestions, setSuggestions] = useState<SuggestedMatch[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasRun, setHasRun] = useState(false);

  // Fetch existing suggestions from DB
  const fetchSuggestions = useCallback(async () => {
    if (!requirementId) return;
    const { data } = await supabase
      .from("suggested_matches")
      .select("*")
      .eq("requirement_id", requirementId)
      .order("score", { ascending: false })
      .limit(MAX_SUGGESTIONS);

    if (data && data.length > 0) {
      // Fetch maid details
      const maidIds = data.map((d: any) => d.maid_id);
      const { data: maids } = await supabase
        .from("maids")
        .select("id, name, phone, work_area, salary_expectation, experience_years, services, skills, languages, photo_url, maid_id, work_type, work_hours")
        .in("id", maidIds);

      const maidMap = Object.fromEntries((maids || []).map((m: any) => [m.id, m]));
      setSuggestions(data.map((d: any) => ({
        ...d,
        breakdown: d.breakdown as MatchBreakdown,
        maid: maidMap[d.maid_id] || null,
      })));
      setHasRun(true);
    } else {
      setSuggestions([]);
    }
  }, [requirementId]);

  useEffect(() => { fetchSuggestions(); }, [fetchSuggestions]);

  // Run auto-match: score all maids, save top N
  const runAutoMatch = useCallback(async (requirement: MatchRequirementInput) => {
    if (!requirementId) return;
    setLoading(true);

    try {
      // Fetch active maids and client languages
      const [maidsRes, clientRes, existingSharesRes] = await Promise.all([
        supabase.from("maids").select("*").eq("status", "active").is("deleted_at", null),
        supabase.from("clients").select("languages").eq("id", clientId).maybeSingle(),
        supabase.from("profile_shares").select("maid_id").eq("client_id", clientId),
      ]);

      const maids = maidsRes.data || [];
      const clientLanguages: string[] = (clientRes.data as any)?.languages || [];
      const alreadySharedIds = new Set((existingSharesRes.data || []).map((s: any) => s.maid_id));

      // Filter and score
      const scored = maids
        .filter((m) => !(m as any).is_blacklisted) // Exclude blacklisted
        .filter((m) => passesHardFilters(m, requirement))
        .map((m) => {
          const breakdown: MatchBreakdown = {
            location: scoreLocation(m, requirement),
            skills: scoreSkills(m, requirement),
            salary: scoreSalary(m, requirement),
            experience: scoreExperience(m),
            language: scoreLanguage(m, clientLanguages),
          };
          return {
            maid_id: m.id,
            score: computeTotalScore(breakdown, { workerBoost: workerTypeBoost(m, requirement) }),
            breakdown,
            isShared: alreadySharedIds.has(m.id),
          };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, MAX_SUGGESTIONS);

      // Clear old suggestions and insert new ones
      await supabase.from("suggested_matches").delete().eq("requirement_id", requirementId);

      if (scored.length > 0) {
        const rows = scored.map((s) => ({
          requirement_id: requirementId,
          maid_id: s.maid_id,
          score: s.score,
          breakdown: s.breakdown as any,
          status: s.isShared ? "already_shared" : "suggested",
        }));
        await supabase.from("suggested_matches").insert(rows as any);
      }

      await fetchSuggestions();
      setHasRun(true);
    } catch (err) {
      console.error("Auto-match error:", err);
    } finally {
      setLoading(false);
    }
  }, [requirementId, clientId, fetchSuggestions]);

  // Share a suggested maid (creates profile_share, does NOT auto-send)
  const shareMaid = useCallback(async (maidId: string) => {
    // Check duplicate
    const { data: existing } = await supabase
      .from("profile_shares")
      .select("id")
      .eq("client_id", clientId)
      .eq("maid_id", maidId)
      .maybeSingle();

    if (existing) return { success: false, message: "Already shared" };

    const { error } = await supabase.from("profile_shares").insert({
      client_id: clientId,
      maid_id: maidId,
      status: "shared",
    });

    if (error) return { success: false, message: error.message };

    // Update suggestion status
    if (requirementId) {
      await supabase
        .from("suggested_matches")
        .update({ status: "shared" } as any)
        .eq("requirement_id", requirementId)
        .eq("maid_id", maidId);
    }

    await fetchSuggestions();
    return { success: true, message: "Profile shared" };
  }, [clientId, requirementId, fetchSuggestions]);

  return { suggestions, loading, hasRun, runAutoMatch, shareMaid, refresh: fetchSuggestions };
}
