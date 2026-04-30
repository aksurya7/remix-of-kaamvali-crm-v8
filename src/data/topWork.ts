// Caller-speed preset: common tasks per service. UI-only helper, not stored in DB.
// Matching is case-insensitive against the available skills loaded from the DB.

export const TOP_WORK_SERVICES = ["house_maid", "babysitter", "patient_care"] as const;
export type TopWorkService = (typeof TOP_WORK_SERVICES)[number];

// Kept for backward compatibility with any existing imports.
export const TOP_WORK_SERVICE = "house_maid";

export const TOP_WORK_PRESETS: Record<TopWorkService, string[]> = {
  house_maid: [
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
    "Floor Cleaning",
    "Grocery Shopping",
  ],
  babysitter: [
    "Feeding",
    "Changing Diaper",
    "Baby Bathing",
    "Baby Massage",
  ],
  patient_care: [
    "Feeding Patient",
    "Bathing Support",
    "Mobility Support",
    "Medicine Reminder",
  ],
};

export const TOP_WORK_SKILLS: string[] = TOP_WORK_PRESETS.house_maid;

const norm = (s: string) => s.trim().toLowerCase();

/**
 * Normalize UI service labels to internal keys.
 * "House Maid" → "house_maid", "Patient Care" → "patient_care", etc.
 */
export function normalizeService(service?: string | null): string {
  if (!service) return "";
  return String(service).trim().toLowerCase().replace(/\s+/g, "_");
}

export type TopWorkScope = "maid" | "client";

/**
 * Maid module: only "house_maid" gets Top Work.
 * Client module: all 3 services (house_maid, babysitter, patient_care) get Top Work,
 * because a client may want household work alongside the main service.
 */
export function isTopWorkService(
  service: string,
  scope: TopWorkScope = "client"
): service is TopWorkService {
  const key = normalizeService(service);
  if (scope === "maid") return key === "house_maid";
  return (TOP_WORK_SERVICES as readonly string[]).includes(key);
}

export function getTopWorkPreset(service: string): string[] {
  const key = normalizeService(service);
  return (TOP_WORK_SERVICES as readonly string[]).includes(key)
    ? TOP_WORK_PRESETS[key as TopWorkService]
    : [];
}

/**
 * Return preset skills that exist in `available` (case-insensitive).
 * Returns the *available* spelling so toggling matches what's in the DB.
 */
export function intersectTopWork(available: string[], service?: string): string[] {
  const preset = service ? getTopWorkPreset(service) : TOP_WORK_PRESETS.house_maid;
  if (preset.length === 0) return [];
  const presetSet = new Set(preset.map(norm));
  return available.filter((a) => presetSet.has(norm(a)));
}

export function topWorkState(
  available: string[],
  selected: string[],
  service?: string
): "all" | "partial" | "none" {
  const applicable = intersectTopWork(available, service);
  if (applicable.length === 0) return "none";
  const sel = new Set(selected.map(norm));
  const matched = applicable.filter((s) => sel.has(norm(s))).length;
  if (matched === 0) return "none";
  if (matched === applicable.length) return "all";
  return "partial";
}

/**
 * Toggle: if all preset (that exist in DB) are selected → remove them; else add the missing ones.
 * Preserves non-preset selections; never duplicates.
 */
export function applyTopWorkToggle(
  available: string[],
  selected: string[],
  service?: string
): string[] {
  const applicable = intersectTopWork(available, service);
  if (applicable.length === 0) return selected;
  const state = topWorkState(available, selected, service);
  const selNorm = new Set(selected.map(norm));
  if (state === "all") {
    const removeSet = new Set(applicable.map(norm));
    return selected.filter((s) => !removeSet.has(norm(s)));
  }
  const merged = [...selected];
  applicable.forEach((s) => {
    if (!selNorm.has(norm(s))) merged.push(s);
  });
  return merged;
}
