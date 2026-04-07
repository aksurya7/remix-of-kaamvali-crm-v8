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
};

export function normalizeValue(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}
