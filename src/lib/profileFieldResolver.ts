/**
 * Field Resolver Layer for Profile Rendering
 * ------------------------------------------
 * Maps a field_key (from `profile_fields` config) to a clean, UI-ready value
 * derived from a Maid or Client entity. Handles JSONB, derived/composed,
 * nested, and couple-specific fields.
 *
 * Returns one of:
 *  - string | number | boolean | null  → simple values
 *  - string[]                          → chip/list display
 *  - { groups: Record<string, string[]> } → grouped chips (e.g. skills by service)
 *  - { kv: Array<{ label: string; value: string }> } → structured key-value blocks
 *  - { items: Array<{ label: string; url?: string }> } → document/file lists
 *
 * UI components branch on the shape to render appropriately.
 */

import { SERVICE_LABELS, ServiceType } from "@/types/maid";
import { composeAddress } from "@/components/shared/AddressBlock";
import { displayName, isCouple, flattenSkills } from "@/lib/coupleDisplay";

export type SkillGroup = { selected: string[]; all?: string[] };

/** Couple-aware skill bundle — UI renders two named blocks. */
export type CoupleSkills = {
  primary: { name?: string; groups: Record<string, SkillGroup> };
  partner?: { name?: string; groups: Record<string, SkillGroup> };
};

export type ResolvedValue =
  | string
  | number
  | boolean
  | null
  | string[]
  | { groups: Record<string, string[] | SkillGroup> }
  | { coupleSkills: CoupleSkills }
  | { kv: Array<{ label: string; value: string }> }
  | { items: Array<{ label: string; url?: string; type?: string }> };

const svcLabel = (k: string) => (SERVICE_LABELS as any)[k] || k;

const DIET_LABELS: Record<string, string> = {
  veg: "Vegetarian",
  vegetarian: "Vegetarian",
  non_veg: "Non-Vegetarian",
  nonveg: "Non-Vegetarian",
  "non-vegetarian": "Non-Vegetarian",
  jain: "Jain",
  vegan: "Vegan",
  eggetarian: "Eggetarian",
};

const prettyDiet = (s: string) => {
  const key = s.trim().toLowerCase().replace(/\s+/g, "_");
  return DIET_LABELS[key] || s.trim().replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
};

/** Expand "both" → Veg + Non-Veg; accept arrays or comma-separated strings. */
function formatDiet(raw: any): string | null {
  if (raw == null || raw === "") return null;
  let parts: string[] = [];
  if (Array.isArray(raw)) parts = raw.map(String);
  else parts = String(raw).split(",").map((s) => s.trim()).filter(Boolean);

  // Expand the legacy "both" enum → Veg + Non-Veg
  parts = parts.flatMap((p) =>
    p.toLowerCase() === "both" ? ["Vegetarian", "Non-Vegetarian"] : [p]
  );

  const seen = new Set<string>();
  const out = parts.map(prettyDiet).filter((p) => {
    const k = p.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return out.length ? out.join(", ") : null;
}

const fmtMoney = (n: any) =>
  typeof n === "number" && !isNaN(n) ? `₹${n.toLocaleString("en-IN")}` : "";

const fmtTime = (t: any) => {
  if (!t) return "";
  const s = String(t);
  // Accept "HH:MM" or "HH:MM:SS"
  const m = s.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return s;
  const h = parseInt(m[1], 10);
  const mm = m[2];
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mm} ${ampm}`;
};

/**
 * Optional context passed to the resolver for fields that need extra data
 * (e.g. master skill lists from the global custom_skills table).
 */
export interface ResolverContext {
  /** Map of service_key (e.g. "house_maid") -> all available skill names. */
  masterSkillsByService?: Record<string, string[]>;
}

/**
 * Core resolver. Returns a UI-ready value, or null when nothing to show.
 */
export function resolveField(
  entity: any,
  field_key: string,
  ctx: ResolverContext = {}
): ResolvedValue {
  if (!entity) return null;

  switch (field_key) {
    // ---------- Identity / display ----------
    case "name":
      return displayName(entity) || entity.name || entity.client_name || null;

    case "display_name":
      return displayName(entity) || null;

    case "partner_name":
      return entity.partner_name || null;

    case "worker_type":
      return entity.worker_type ? String(entity.worker_type).replace(/_/g, " ") : null;

    case "is_couple":
      return isCouple(entity);

    // ---------- Services (badges) ----------
    case "services":
    case "services_needed": {
      const raw: string[] = entity.services || entity.services_needed || [];
      if (!Array.isArray(raw) || raw.length === 0) return null;
      return raw.map(svcLabel);
    }

    case "primary_service":
    case "service_type":
      return entity.primary_service || entity.service_type
        ? svcLabel(entity.primary_service || entity.service_type)
        : null;

    // ---------- Skills (couple-aware, grouped by service) ----------
    case "skills": {
      const master = ctx.masterSkillsByService || {};
      const toGroup = (svcKey: string, selected: string[]): SkillGroup => {
        const all = master[svcKey];
        if (!all || !all.length) return { selected };
        const union = Array.from(new Set([...all, ...selected]));
        return { selected, all: union };
      };
      const buildGroups = (src: any): Record<string, SkillGroup> => {
        if (!src || typeof src !== "object") return {};
        const out: Record<string, SkillGroup> = {};
        for (const [svc, list] of Object.entries(src)) {
          if (svc === "__meta") continue;
          if (Array.isArray(list) && list.length) {
            out[svcLabel(svc)] = toGroup(svc, list as string[]);
          }
        }
        return out;
      };

      const primaryGroups = buildGroups(entity.skills);

      if (isCouple(entity)) {
        const partnerGroups = buildGroups(entity.partner_skills_detailed);
        const hasAny = Object.keys(primaryGroups).length || Object.keys(partnerGroups).length;
        if (!hasAny) return null;
        return {
          coupleSkills: {
            primary: { name: entity.name || "Worker A", groups: primaryGroups },
            partner: { name: entity.partner_name || "Partner", groups: partnerGroups },
          },
        };
      }

      return Object.keys(primaryGroups).length ? { groups: primaryGroups } : null;
    }

    case "skills_flat":
      return flattenSkills(entity.skills) ?? null;

    case "partner_skills": {
      const detailed = entity.partner_skills_detailed;
      if (detailed && typeof detailed === "object") {
        const out: string[] = [];
        for (const [k, v] of Object.entries(detailed)) {
          if (k === "__meta") continue;
          if (Array.isArray(v)) out.push(...(v as string[]));
        }
        if (out.length) return out;
      }
      return Array.isArray(entity.partner_skills) && entity.partner_skills.length
        ? entity.partner_skills
        : null;
    }

    // ---------- Cook details ----------
    case "cook_details": {
      const cd = entity.cook_details;
      if (!cd || typeof cd !== "object") return null;
      const kv: Array<{ label: string; value: string }> = [];
      const dietValue = formatDiet(cd.diet_type_list ?? cd.diet_type);
      if (dietValue) kv.push({ label: "Can Cook", value: dietValue });
      if (Array.isArray(cd.cuisines) && cd.cuisines.length)
        kv.push({ label: "Cuisines", value: cd.cuisines.join(", ") });
      if (cd.best_dishes) kv.push({ label: "Best Dishes", value: String(cd.best_dishes) });
      if (cd.visit_type) kv.push({ label: "Visit Type", value: String(cd.visit_type).replace(/_/g, " ") });
      if (cd.meals_per_visit) kv.push({ label: "Meals / Visit", value: String(cd.meals_per_visit) });
      return kv.length ? { kv } : null;
    }

    // ---------- Location / Address ----------
    case "location":
    case "current_address":
    case "full_address": {
      const composed = composeAddress(entity);
      if (composed) return composed;
      return entity.current_address || entity.location || null;
    }

    case "work_area":
    case "work_areas": {
      const wa = entity.work_areas ?? entity.work_area;
      if (Array.isArray(wa)) return wa.length ? wa : null;
      if (typeof wa === "string" && wa.trim())
        return wa.split(",").map((s) => s.trim()).filter(Boolean);
      return null;
    }

    case "native_place":
      return entity.native_place || null;

    // ---------- Salary (range) ----------
    case "salary":
    case "salary_range": {
      const min = entity.salary_min;
      const max = entity.salary_max;
      if (min && max) return `${fmtMoney(min)} – ${fmtMoney(max)}`;
      if (min) return `From ${fmtMoney(min)}`;
      if (max) return `Up to ${fmtMoney(max)}`;
      if (entity.salary_expectation) return fmtMoney(entity.salary_expectation);
      return null;
    }

    case "budget":
    case "budget_range": {
      const min = entity.budget_min;
      const max = entity.budget_max;
      if (min && max) return `${fmtMoney(min)} – ${fmtMoney(max)}`;
      if (min) return `From ${fmtMoney(min)}`;
      if (max) return `Up to ${fmtMoney(max)}`;
      return null;
    }

    case "salary_min":
    case "salary_max":
    case "salary_expectation":
    case "budget_min":
    case "budget_max":
    case "current_salary":
      return entity[field_key] ? fmtMoney(entity[field_key]) : null;

    // ---------- Availability ----------
    case "availability":
    case "availability_text": {
      if (entity.available_now) return "Available now";
      if (entity.available_from) {
        try {
          return `Available from ${new Date(entity.available_from).toLocaleDateString()}`;
        } catch {
          return `Available from ${entity.available_from}`;
        }
      }
      if (entity.joining_urgency) return String(entity.joining_urgency).replace(/_/g, " ");
      return null;
    }

    case "work_schedule": {
      const wt = entity.work_type ? String(entity.work_type).replace(/_/g, " ") : null;
      const hrs = entity.work_hours ? `${entity.work_hours}h` : null;
      const start = fmtTime(entity.start_time);
      const end = fmtTime(entity.end_time);
      const window = start && end ? `${start} – ${end}` : start || end || "";
      const parts = [wt, hrs, window].filter(Boolean);
      return parts.length ? parts.join(" • ") : null;
    }

    case "start_time":
    case "end_time":
      return fmtTime(entity[field_key]) || null;

    // ---------- Documents ----------
    case "documents": {
      const items: Array<{ label: string; url?: string; type?: string }> = [];
      if (entity.photo_url) items.push({ label: "Photo", url: entity.photo_url, type: "photo" });
      if (entity.aadhaar_front_url)
        items.push({ label: "Aadhaar (Front)", url: entity.aadhaar_front_url, type: "aadhaar_front" });
      if (entity.aadhaar_back_url)
        items.push({ label: "Aadhaar (Back)", url: entity.aadhaar_back_url, type: "aadhaar_back" });
      const extra = entity.extra_documents;
      if (Array.isArray(extra)) {
        extra.forEach((d: any, i: number) => {
          if (d?.url) items.push({ label: d.name || `Document ${i + 1}`, url: d.url, type: d.type });
        });
      }
      return items.length ? { items } : null;
    }

    // ---------- Languages ----------
    case "languages": {
      const detailed = entity.languages_detailed;
      if (Array.isArray(detailed) && detailed.length) {
        return detailed
          .map((l: any) =>
            typeof l === "string" ? l : l?.language && l?.proficiency ? `${l.language} (${l.proficiency})` : l?.language || ""
          )
          .filter(Boolean);
      }
      if (Array.isArray(entity.languages) && entity.languages.length) return entity.languages;
      return null;
    }

    // ---------- Pets ----------
    case "pets":
    case "pet_summary": {
      const counts = entity.pet_counts;
      if (counts && typeof counts === "object") {
        const out = Object.entries(counts)
          .filter(([, v]) => Number(v) > 0)
          .map(([k, v]) => `${v} ${k}`);
        if (out.length) return out;
      }
      if (Array.isArray(entity.pet_types_handled) && entity.pet_types_handled.length)
        return entity.pet_types_handled;
      return entity.pet_friendly ? "Pet-friendly" : null;
    }

    // ---------- Lead source ----------
    case "lead_source": {
      const src = entity.lead_source ? String(entity.lead_source).replace(/_/g, " ") : null;
      const detail = entity.lead_source_detail || entity.referral_entity_name || entity.agency_name;
      if (src && detail) return `${src} — ${detail}`;
      return src || detail || null;
    }

    // ---------- Couple structured ----------
    case "couple_overview": {
      if (!isCouple(entity)) return null;
      const kv: Array<{ label: string; value: string }> = [];
      if (entity.name) kv.push({ label: "Worker A", value: entity.name });
      if (entity.partner_name) kv.push({ label: "Worker B", value: entity.partner_name });
      if (entity.age) kv.push({ label: "Age A", value: String(entity.age) });
      if (entity.partner_age) kv.push({ label: "Age B", value: String(entity.partner_age) });
      if (entity.both_live_in != null)
        kv.push({ label: "Both Live-in", value: entity.both_live_in ? "Yes" : "No" });
      return kv.length ? { kv } : null;
    }

    // ---------- House / family (client) ----------
    case "house":
    case "house_details": {
      const kv: Array<{ label: string; value: string }> = [];
      if (entity.bhk_type) kv.push({ label: "BHK", value: String(entity.bhk_type) });
      if (entity.house_size) kv.push({ label: "Size", value: String(entity.house_size) });
      if (entity.num_persons) kv.push({ label: "Family Size", value: String(entity.num_persons) });
      if (entity.num_kids) kv.push({ label: "Kids", value: String(entity.num_kids) });
      if (entity.num_elders) kv.push({ label: "Elders", value: String(entity.num_elders) });
      return kv.length ? { kv } : null;
    }

    // ---------- Boolean flags → meaningful text or hidden ----------
    case "pet_friendly":
      return entity.pet_friendly ? "Pet friendly" : null;
    case "negotiable":
    case "salary_negotiable":
      return entity.salary_negotiable || entity.negotiable ? "Salary negotiable" : null;
    case "both_live_in":
      return entity.both_live_in ? "Both partners live-in" : null;
    case "available_now":
      return entity.available_now ? "Available now" : null;
    case "has_passport":
      return entity.has_passport ? "Has passport" : null;
    case "willing_to_travel":
      return entity.willing_to_travel ? "Willing to travel" : null;
    case "is_vaccinated":
      return entity.is_vaccinated ? "Vaccinated" : null;

    // ---------- Generic fallback ----------
    default: {
      const v = getNested(entity, field_key);
      if (v == null || v === "") return null;
      // Hide raw booleans by default — they should have explicit cases above
      // or be configured with a label_override in profile_fields.
      if (typeof v === "boolean") return v ? "Yes" : null;
      return v;
    }
  }
}

/** Read possibly nested keys like "cook_details.diet_type". */
function getNested(obj: any, path: string): any {
  if (!path.includes(".")) return obj?.[path];
  return path.split(".").reduce((acc, k) => (acc == null ? acc : acc[k]), obj);
}

/**
 * Detect the resolved value's shape — useful for UI branching.
 */
export type ResolvedShape = "empty" | "scalar" | "list" | "groups" | "coupleSkills" | "kv" | "items";

export function shapeOf(v: ResolvedValue): ResolvedShape {
  if (v == null || v === "") return "empty";
  if (Array.isArray(v)) return v.length ? "list" : "empty";
  if (typeof v === "object") {
    if ("groups" in v) return Object.keys(v.groups).length ? "groups" : "empty";
    if ("coupleSkills" in v) {
      const cs = (v as any).coupleSkills as CoupleSkills;
      const a = Object.keys(cs.primary?.groups || {}).length;
      const b = Object.keys(cs.partner?.groups || {}).length;
      return a + b > 0 ? "coupleSkills" : "empty";
    }
    if ("kv" in v) return v.kv.length ? "kv" : "empty";
    if ("items" in v) return v.items.length ? "items" : "empty";
  }
  return "scalar";
}
