// Shared match scoring functions used by MatchEngine and Auto-Suggest

export const WEIGHTS = { location: 0.25, skills: 0.35, salary: 0.25, experience: 0.08, language: 0.07 };

export interface MatchBreakdown {
  location: number;
  skills: number;
  salary: number;
  experience: number;
  language: number;
}

export interface MatchRequirementInput {
  service_type: string;
  location: string;
  budget_min: number;
  budget_max: number;
  hours_needed: string;
  work_type: string;
  skills?: Record<string, string[]>;
  needs_worker_type?: string; // "single" | "couple" | "either"
}

export function scoreLocation(maid: any, req: MatchRequirementInput): number {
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

export function scoreSkills(maid: any, req: MatchRequirementInput): number {
  const reqSkills = req.skills || {};
  const serviceSkills = reqSkills[req.service_type] || [];
  if (serviceSkills.length === 0) return 80;
  const maidSkills: Record<string, any> = typeof maid.skills === "object" && maid.skills ? maid.skills : {};
  const maidServiceSkills: string[] = (maidSkills[req.service_type] as string[]) || [];
  if (maidServiceSkills.length === 0) return 20;
  const matched = serviceSkills.filter((s: string) =>
    maidServiceSkills.some((ms: string) => ms.toLowerCase() === s.toLowerCase())
  );
  return Math.round((matched.length / serviceSkills.length) * 100);
}

export function scoreSalary(maid: any, req: MatchRequirementInput): number {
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

export function scoreExperience(maid: any): number {
  const exp = maid.experience_years;
  if (exp == null) return 50;
  if (exp >= 5) return 100;
  if (exp >= 3) return 80;
  if (exp >= 1) return 60;
  return 30;
}

export function scoreLanguage(maid: any, clientLanguages: string[]): number {
  if (!clientLanguages || clientLanguages.length === 0) return 70;
  const maidLangs: string[] = maid.languages || [];
  if (maidLangs.length === 0) return 30;
  const matched = clientLanguages.filter((cl) =>
    maidLangs.some((ml: string) => ml.toLowerCase() === cl.toLowerCase())
  );
  if (matched.length === 0) return 20;
  return Math.round((matched.length / clientLanguages.length) * 100);
}

export function computeTotalScore(breakdown: MatchBreakdown, opts?: { workerBoost?: number }): number {
  const base = Math.round(
    breakdown.location * WEIGHTS.location +
    breakdown.skills * WEIGHTS.skills +
    breakdown.salary * WEIGHTS.salary +
    breakdown.experience * WEIGHTS.experience +
    breakdown.language * WEIGHTS.language
  );
  return Math.min(100, base + (opts?.workerBoost || 0));
}

// Returns a bonus when the maid's worker_type matches the client need.
// Exact match (single_female / single_male / couple) → +15
// "single" generic vs any single_* → +10
// Couple requested but maid is single → -10 (strong de-prioritization)
// "either" → 0
export function workerTypeBoost(maid: any, req: MatchRequirementInput): number {
  const need = (req.needs_worker_type || "either").toLowerCase();
  const maidType = (maid.worker_type || "single_female").toLowerCase();
  if (need === "either" || !need) return 0;
  if (need === maidType) return 15; // exact match
  const isCouple = maidType === "couple";
  if (need === "couple") return isCouple ? 15 : -10;
  if (need === "single") return !isCouple ? 10 : -5;
  // Specific single_* requested but maid is the other gender or couple
  if ((need === "single_female" || need === "single_male") && isCouple) return -8;
  return -5;
}

export function getScoreLabel(score: number): { label: string; color: string } {
  if (score >= 80) return { label: "Excellent", color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" };
  if (score >= 60) return { label: "Good", color: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400" };
  return { label: "Average", color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" };
}

export function passesHardFilters(maid: any, req: MatchRequirementInput): boolean {
  // Service match
  const maidServices: string[] = maid.services || [];
  if (!maidServices.includes(req.service_type)) return false;

  // Hours — primary OR acceptable list (any maid hour >= required passes)
  if (req.hours_needed && (maid.work_hours || (maid.acceptable_work_hours?.length))) {
    const reqHrs = parseFloat(req.hours_needed);
    const candidates: number[] = [];
    if (maid.work_hours) candidates.push(parseFloat(maid.work_hours));
    for (const h of (maid.acceptable_work_hours || [])) {
      const n = parseFloat(h);
      if (!isNaN(n)) candidates.push(n);
    }
    if (!isNaN(reqHrs) && candidates.length && !candidates.some((h) => !isNaN(h) && h >= reqHrs)) {
      return false;
    }
  }

  // Work type — primary OR acceptable
  if (req.work_type && (maid.work_type || (maid.acceptable_work_types?.length))) {
    const wanted = String(req.work_type).toLowerCase();
    const pool = [maid.work_type, ...(maid.acceptable_work_types || [])]
      .filter(Boolean)
      .map((s: any) => String(s).toLowerCase());
    if (pool.length && !pool.includes(wanted)) return false;
  }

  // Location overlap
  if (req.location && maid.work_area) {
    const reqLoc = req.location.toLowerCase().trim();
    const maidLoc = maid.work_area.toLowerCase().trim();
    const reqWords = reqLoc.split(/[\s,]+/).filter(Boolean);
    const maidWords = maidLoc.split(/[\s,]+/).filter(Boolean);
    const hasOverlap = reqWords.some((w) =>
      maidWords.some((mw) => mw.includes(w) || w.includes(mw))
    );
    if (!hasOverlap && !maidLoc.includes(reqLoc) && !reqLoc.includes(maidLoc)) return false;
  }

  return true;
}

/**
 * Soft preference penalty/bonus for primary vs acceptable matches.
 * - Primary work_type match  →  +5
 * - Acceptable-only match    →   0 (passes but no boost)
 * - Primary work_hours match →  +3
 */
export function preferenceBoost(maid: any, req: MatchRequirementInput): number {
  let bonus = 0;
  if (req.work_type && maid.work_type &&
      String(maid.work_type).toLowerCase() === String(req.work_type).toLowerCase()) {
    bonus += 5;
  }
  if (req.hours_needed && maid.work_hours &&
      parseFloat(maid.work_hours) === parseFloat(req.hours_needed)) {
    bonus += 3;
  }
  return bonus;
}
