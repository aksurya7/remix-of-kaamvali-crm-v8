// Profile completion percentage calculator for maids and clients

interface CompletionResult {
  percentage: number;
  filled: number;
  total: number;
  missing: string[];
}

const MAID_FIELDS: { key: string; label: string; required: boolean; check: (m: any) => boolean }[] = [
  { key: "name", label: "Name", required: true, check: (m) => !!m.name },
  { key: "phone", label: "Phone", required: true, check: (m) => !!m.phone },
  { key: "work_area", label: "Work Area", required: true, check: (m) => !!m.work_area },
  { key: "current_address", label: "Address", required: true, check: (m) => !!m.current_address },
  { key: "services", label: "Services", required: true, check: (m) => m.services?.length > 0 },
  { key: "work_type", label: "Work Type", required: true, check: (m) => !!m.work_type },
  { key: "work_hours", label: "Work Hours", required: true, check: (m) => !!m.work_hours },
  { key: "gender", label: "Gender", required: true, check: (m) => !!m.gender },
  { key: "age", label: "Age", required: false, check: (m) => !!m.age },
  { key: "religion", label: "Religion", required: false, check: (m) => !!m.religion },
  { key: "photo_url", label: "Photo", required: false, check: (m) => !!m.photo_url },
  { key: "salary_expectation", label: "Salary", required: false, check: (m) => !!m.salary_expectation },
  { key: "experience_years", label: "Experience", required: false, check: (m) => m.experience_years != null },
  { key: "languages", label: "Languages", required: false, check: (m) => m.languages?.length > 0 },
  { key: "native_place", label: "Native Place", required: false, check: (m) => !!m.native_place },
  { key: "alt_phone", label: "Alt Phone", required: false, check: (m) => !!m.alt_phone },
  { key: "documents", label: "Documents", required: false, check: (m) => Array.isArray(m.documents) && m.documents.length > 0 },
  { key: "skills", label: "Skills", required: false, check: (m) => m.skills && Object.keys(m.skills).length > 0 && Object.values(m.skills).some((v: any) => v?.length > 0) },
];

const CLIENT_FIELDS: { key: string; label: string; required: boolean; check: (c: any) => boolean }[] = [
  { key: "client_name", label: "Name", required: true, check: (c) => !!c.client_name },
  { key: "phone", label: "Phone", required: true, check: (c) => !!c.phone && c.phone !== "0000000000" },
  { key: "location", label: "Location", required: true, check: (c) => !!c.location },
  { key: "hours_needed", label: "Job Type", required: true, check: (c) => !!c.hours_needed },
  { key: "services_needed", label: "Services", required: false, check: (c) => c.services_needed?.length > 0 },
  { key: "budget_min", label: "Budget Min", required: false, check: (c) => c.budget_min > 0 },
  { key: "budget_max", label: "Budget Max", required: false, check: (c) => c.budget_max > 0 },
  { key: "timing", label: "Timing", required: false, check: (c) => !!c.timing },
  { key: "bhk", label: "BHK", required: false, check: (c) => !!c.bhk },
  { key: "num_persons", label: "Persons", required: false, check: (c) => c.num_persons != null && c.num_persons > 0 },
  { key: "special_requirements", label: "Special Requirements", required: false, check: (c) => !!c.special_requirements },
  { key: "lead_type", label: "Lead Type", required: false, check: (c) => !!c.lead_type && c.lead_type !== "unknown" },
  { key: "lead_score", label: "Lead Score", required: false, check: (c) => c.lead_score > 0 },
  { key: "ready_to_pay_status", label: "Agency Fees Status", required: false, check: (c) => !!c.ready_to_pay_status && c.ready_to_pay_status !== "not_asked" },
  { key: "pref_religion", label: "Maid Religion Pref", required: false, check: (c) => !!c.pref_religion },
  { key: "pref_experience", label: "Experience Pref", required: false, check: (c) => !!c.pref_experience && c.pref_experience !== "any" },
];

export function getMaidCompletion(maid: any): CompletionResult {
  const total = MAID_FIELDS.length;
  const missing: string[] = [];
  let filled = 0;
  for (const f of MAID_FIELDS) {
    if (f.check(maid)) filled++;
    else missing.push(f.label);
  }
  return { percentage: Math.round((filled / total) * 100), filled, total, missing };
}

export function getClientCompletion(client: any): CompletionResult {
  const total = CLIENT_FIELDS.length;
  const missing: string[] = [];
  let filled = 0;
  for (const f of CLIENT_FIELDS) {
    if (f.check(client)) filled++;
    else missing.push(f.label);
  }
  return { percentage: Math.round((filled / total) * 100), filled, total, missing };
}
