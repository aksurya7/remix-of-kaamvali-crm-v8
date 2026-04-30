// Caller-speed preset: common household tasks for house_maid only.
// Not stored in DB — UI helper only. Selection still uses existing skill chips.

export const TOP_WORK_SERVICE = "house_maid";

export const TOP_WORK_SKILLS: string[] = [
  "Sweeping",
  "Mopping",
  "Utensils Cleaning",
  "Dusting",
  "Clothes Washing (Hand)",
  "Clothes Washing (Machine)",
  "Clothes Folding",
  "Ironing",
  "Bathroom Cleaning",
  "Kitchen Cleaning",
];

const norm = (s: string) => s.trim().toLowerCase();

/** Return the skill names from `available` that match Top Work (case-insensitive). */
export function intersectTopWork(available: string[]): string[] {
  const set = new Set(available.map(norm));
  return TOP_WORK_SKILLS.filter((s) => set.has(norm(s)));
}

/** Compute Top Work toggle state vs currently-selected skills. */
export function topWorkState(available: string[], selected: string[]): "all" | "partial" | "none" {
  const applicable = intersectTopWork(available);
  if (applicable.length === 0) return "none";
  const sel = new Set(selected.map(norm));
  const matched = applicable.filter((s) => sel.has(norm(s))).length;
  if (matched === 0) return "none";
  if (matched === applicable.length) return "all";
  return "partial";
}

/**
 * Toggle Top Work: if all already selected → remove them; otherwise add the missing ones.
 * Never duplicates an already-selected skill. Preserves non-TopWork selections.
 */
export function applyTopWorkToggle(available: string[], selected: string[]): string[] {
  const applicable = intersectTopWork(available);
  if (applicable.length === 0) return selected;
  const state = topWorkState(available, selected);
  const selNorm = new Set(selected.map(norm));
  if (state === "all") {
    const removeSet = new Set(applicable.map(norm));
    return selected.filter((s) => !removeSet.has(norm(s)));
  }
  // none or partial → add any missing
  const merged = [...selected];
  applicable.forEach((s) => {
    if (!selNorm.has(norm(s))) merged.push(s);
  });
  return merged;
}
