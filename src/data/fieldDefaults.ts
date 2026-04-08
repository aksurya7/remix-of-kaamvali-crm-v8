import { MUMBAI_AREAS, RELIGIONS, LANGUAGES, CUISINES } from "@/data/serviceSkills";

// Central registry of all dropdown fields and their static defaults
export const FIELD_DEFAULTS: Record<string, string[]> = {
  location: MUMBAI_AREAS,
  religion: RELIGIONS,
  language: LANGUAGES,
  cuisine: CUISINES,
  native_place: [
    "Mumbai", "Delhi", "Bihar", "UP", "Rajasthan", "West Bengal",
    "Jharkhand", "Odisha", "Maharashtra", "Gujarat", "Tamil Nadu",
    "Kerala", "Karnataka", "Madhya Pradesh", "Chhattisgarh", "Assam",
    "Punjab", "Haryana", "Uttarakhand", "Goa",
  ],
  bhk: ["1 BHK", "2 BHK", "3 BHK", "4 BHK", "5 BHK", "Studio", "Penthouse", "Villa", "Bungalow"],
  payment_mode: ["Cash", "UPI", "Bank Transfer", "Cheque"],
  diet_type: ["Vegetarian", "Non-Vegetarian", "Vegan", "Jain", "Eggetarian"],
  work_type: ["Full Time", "Part Time", "Live In"],
  lead_type: ["Unknown", "Legit", "Not Legit"],
  lost_reason: [
    "Unable to connect", "Budget issue", "Wrong number",
    "Found elsewhere", "Not interested anymore",
    "Location mismatch", "Timing mismatch", "Other",
  ],
  age: Array.from({ length: 53 }, (_, i) => String(18 + i)),
  salary: [
    "5000", "6000", "7000", "8000", "9000", "10000",
    "12000", "14000", "15000", "18000", "20000", "25000",
    "30000", "35000", "40000", "50000",
  ],
};

// Display names for admin UI
export const FIELD_LABELS: Record<string, string> = {
  location: "Locations / Areas",
  religion: "Religions",
  language: "Languages",
  cuisine: "Cuisines",
  native_place: "Native Places",
  bhk: "BHK Options",
  payment_mode: "Payment Modes",
  diet_type: "Diet Types",
  work_type: "Work Types",
  lead_type: "Lead Types",
  lost_reason: "Lost Reasons",
  age: "Age Options",
  salary: "Salary Options",
};

// System-managed fields that admin cannot add/remove custom values for
export const LOCKED_FIELDS = new Set(["lead_type", "work_type"]);

export const COMMUNITY_BY_RELIGION: Record<string, string[]> = {
  Hindu: ["Marathi", "Gujarati", "Rajasthani", "South Indian", "North Indian", "Brahmin", "Baniya", "Kshatriya", "Scheduled Caste", "Scheduled Tribe", "OBC", "Other"],
  Muslim: ["Sunni", "Shia", "Bohra", "Pathan", "Ansari", "Sheikh", "Syed", "Other"],
  Christian: ["Catholic", "Protestant", "Syrian Christian", "Evangelical", "Other"],
  Sikh: ["Jat Sikh", "Khatri", "Ramgarhia", "Mazhabhi", "Other"],
  Buddhist: ["Ambedkarite", "Theravada", "Mahayana", "Other"],
  Jain: ["Digambara", "Shwetambara", "Other"],
  Parsi: ["Parsi"],
  Other: ["Other"],
};

export function normalizeValue(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

/**
 * Slugify for fuzzy matching — strips spaces, hyphens, dots, lowercases
 * "Mira Road" → "miraroad", "Miraroad" → "miraroad"
 */
export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\s\-_.,'()]+/g, "")
    .trim();
}

/**
 * Check if a value fuzzy-matches any existing option.
 * Returns the matching option string if found, null otherwise.
 */
export function findFuzzyMatch(value: string, existingOptions: string[]): string | null {
  const slug = slugify(value);
  if (!slug) return null;
  for (const opt of existingOptions) {
    if (slugify(opt) === slug) return opt;
  }
  return null;
}
