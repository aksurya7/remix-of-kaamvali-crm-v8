// Centralized helpers for Couple Worker display logic.
// Worker A = main columns. Worker B = partner_* columns.

export interface CoupleSlim {
  worker_type?: string | null;
  name?: string | null;
  partner_name?: string | null;
  gender?: string | null;
  partner_gender?: string | null;
  skills?: Record<string, string[]> | null;
  partner_skills_detailed?: Record<string, string[]> | null;
  partner_skills?: string[] | null;
  salary_expectation?: number | null;
  salary_min?: number | null;
  salary_max?: number | null;
}

export const isCouple = (m?: CoupleSlim | null) => (m?.worker_type || "") === "couple";

/** Display name: "Shilpa + Aman" for couples, else just name. */
export function displayName(m: CoupleSlim | null | undefined): string {
  if (!m) return "";
  if (isCouple(m) && m.partner_name) return `${m.name || "Worker A"} + ${m.partner_name}`;
  return m.name || "";
}

/** Flatten a per-service skills jsonb to a flat unique list. */
export function flattenSkills(skills?: Record<string, string[]> | null): string[] {
  if (!skills) return [];
  const out = new Set<string>();
  Object.values(skills).forEach((arr) => (arr || []).forEach((s) => out.add(s)));
  return Array.from(out);
}

/** All skills across both workers (flat, lowercased) — used for filtering. */
export function allCoupleSkillsLower(m: CoupleSlim): string[] {
  const a = flattenSkills(m.skills);
  const b = flattenSkills(m.partner_skills_detailed);
  const legacy = m.partner_skills || [];
  return [...a, ...b, ...legacy].map((s) => s.toLowerCase().trim()).filter(Boolean);
}

/** Does the couple/single have a given skill keyword (case-insensitive substring)? */
export function hasCoupleSkill(m: CoupleSlim, keyword: string): boolean {
  const k = keyword.toLowerCase().trim();
  if (!k) return false;
  return allCoupleSkillsLower(m).some((s) => s.includes(k));
}

/** Per-worker top skills preview, e.g. for list cards. */
export function topSkillsPerWorker(m: CoupleSlim, max = 3): { workerA: string[]; workerB: string[] } {
  return {
    workerA: flattenSkills(m.skills).slice(0, max),
    workerB: [
      ...flattenSkills(m.partner_skills_detailed),
      ...(m.partner_skills || []),
    ].slice(0, max),
  };
}

/** Dynamic section label: "Skills of Shilpa" or fallback "Worker A". */
export function workerLabel(name: string | null | undefined, fallback: "A" | "B"): string {
  return name?.trim() ? name.trim() : `Worker ${fallback}`;
}
