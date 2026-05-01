import Papa from "papaparse";
import { supabase } from "@/integrations/supabase/client";
import { ServiceType, SERVICE_LABELS } from "@/types/maid";

// ---------- Strict schema ----------
export const IMPORT_COLUMNS = [
  "name",
  "phone",
  "services",
  "skills_house_maid",
  "skills_cook",
  "skills_babysitter",
  "skills_patient_care",
  "work_type",
  "work_area",
  "salary_min",
  "salary_max",
  "worker_type",
  "partner_name",
  "photo_url",
  "aadhaar_url",
] as const;

export type ImportColumn = (typeof IMPORT_COLUMNS)[number];

export const VALID_SERVICES: ServiceType[] = [
  "house_maid",
  "cook",
  "babysitter",
  "elder_care",
  "patient_care",
  "japa_maid",
  "housekeeping",
];

export const VALID_WORK_TYPES = ["full_time", "part_time", "live_in"] as const;
export const VALID_WORKER_TYPES = ["single_female", "single_male", "couple"] as const;

const SKILL_COL_TO_SERVICE: Record<string, ServiceType> = {
  skills_house_maid: "house_maid",
  skills_cook: "cook",
  skills_babysitter: "babysitter",
  skills_patient_care: "patient_care",
};

// ---------- Types ----------
export interface RawRow {
  [key: string]: string | undefined;
}

export interface ParsedRow {
  rowNumber: number; // 2-indexed (header is row 1)
  raw: RawRow;
  data: {
    name: string;
    phone: string;
    services: ServiceType[];
    skills: Partial<Record<ServiceType, string[]>>;
    work_type: string | null;
    work_area: string | null;
    salary_min: number | null;
    salary_max: number | null;
    worker_type: string;
    partner_name: string | null;
    photo_url: string | null;
    aadhaar_url: string | null;
  };
  errors: string[];
  warnings: string[];
  unknownSkills: { service: ServiceType; name: string }[];
  isValid: boolean;
}

export interface ParseSummary {
  rows: ParsedRow[];
  validCount: number;
  errorCount: number;
  totalUnknownSkills: number;
  missingColumns: string[];
  extraColumns: string[];
}

// ---------- Helpers ----------
const isUrl = (v: string): boolean => {
  if (!v) return false;
  try {
    const u = new URL(v);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
};

const normPhone = (v: string): string => v.replace(/\D/g, "");
const isPhone = (v: string): boolean => /^[6-9]\d{9}$/.test(normPhone(v));

const splitPipe = (v?: string): string[] =>
  (v || "")
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);

// ---------- Parse + Validate ----------
export async function parseAndValidateCSV(file: File): Promise<ParseSummary> {
  const raw = await new Promise<RawRow[]>((resolve, reject) => {
    Papa.parse<RawRow>(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim(),
      complete: (res) => resolve(res.data || []),
      error: (e) => reject(e),
    });
  });

  // Header check
  const headers = raw.length > 0 ? Object.keys(raw[0]) : [];
  const missingColumns = IMPORT_COLUMNS.filter((c) => !headers.includes(c));
  const extraColumns = headers.filter(
    (h) => !IMPORT_COLUMNS.includes(h as ImportColumn)
  );

  // Load known skills for soft matching
  const { data: knownSkills } = await supabase
    .from("custom_skills")
    .select("name, service_type")
    .eq("is_active", true);

  const knownSet = new Set(
    (knownSkills || []).map(
      (s: any) => `${s.service_type}::${s.name.toLowerCase()}`
    )
  );

  const rows: ParsedRow[] = raw.map((r, idx) => {
    const errors: string[] = [];
    const warnings: string[] = [];
    const unknownSkills: { service: ServiceType; name: string }[] = [];

    const name = (r.name || "").trim();
    if (!name) errors.push("Name is required");
    if (name.length > 100) errors.push("Name too long (max 100)");

    const phoneRaw = (r.phone || "").trim();
    if (!phoneRaw) errors.push("Phone is required");
    else if (!isPhone(phoneRaw))
      errors.push("Phone must be a valid 10-digit Indian mobile (starts 6-9)");
    const phone = normPhone(phoneRaw);

    // Services
    const servicesRaw = splitPipe(r.services);
    if (servicesRaw.length === 0) errors.push("At least one service is required");
    const services: ServiceType[] = [];
    servicesRaw.forEach((s) => {
      if (VALID_SERVICES.includes(s as ServiceType)) {
        services.push(s as ServiceType);
      } else {
        errors.push(`Invalid service "${s}". Allowed: ${VALID_SERVICES.join(", ")}`);
      }
    });

    // Skills (per-service columns)
    const skills: Partial<Record<ServiceType, string[]>> = {};
    Object.entries(SKILL_COL_TO_SERVICE).forEach(([col, svc]) => {
      const list = splitPipe(r[col]);
      if (list.length === 0) return;
      if (!services.includes(svc)) {
        warnings.push(
          `Skills provided for "${SERVICE_LABELS[svc]}" but service not selected — ignored`
        );
        return;
      }
      skills[svc] = list;
      list.forEach((skillName) => {
        if (!knownSet.has(`${svc}::${skillName.toLowerCase()}`)) {
          unknownSkills.push({ service: svc, name: skillName });
        }
      });
    });

    // Work type
    const work_type = (r.work_type || "").trim() || null;
    if (work_type && !VALID_WORK_TYPES.includes(work_type as any)) {
      errors.push(
        `Invalid work_type "${work_type}". Allowed: ${VALID_WORK_TYPES.join(", ")}`
      );
    }

    // Worker type
    const worker_type = (r.worker_type || "").trim() || "single_female";
    if (!VALID_WORKER_TYPES.includes(worker_type as any)) {
      errors.push(
        `Invalid worker_type "${worker_type}". Allowed: ${VALID_WORKER_TYPES.join(", ")}`
      );
    }

    const partner_name = (r.partner_name || "").trim() || null;
    if (worker_type === "couple" && !partner_name) {
      errors.push("partner_name is required when worker_type is couple");
    }

    // Salary
    const parseInt0 = (v?: string): number | null => {
      const t = (v || "").trim();
      if (!t) return null;
      const n = Number(t);
      return Number.isFinite(n) && n >= 0 ? Math.floor(n) : NaN;
    };
    const salary_min = parseInt0(r.salary_min);
    const salary_max = parseInt0(r.salary_max);
    if (Number.isNaN(salary_min as number)) errors.push("salary_min is not a valid number");
    if (Number.isNaN(salary_max as number)) errors.push("salary_max is not a valid number");
    if (
      typeof salary_min === "number" &&
      typeof salary_max === "number" &&
      salary_min > salary_max
    ) {
      errors.push("salary_min cannot be greater than salary_max");
    }

    // URLs
    const photo_url = (r.photo_url || "").trim() || null;
    if (photo_url && !isUrl(photo_url)) errors.push("photo_url must be a valid http(s) URL");
    const aadhaar_url = (r.aadhaar_url || "").trim() || null;
    if (aadhaar_url && !isUrl(aadhaar_url))
      errors.push("aadhaar_url must be a valid http(s) URL");

    const work_area = (r.work_area || "").trim() || null;

    return {
      rowNumber: idx + 2,
      raw: r,
      data: {
        name,
        phone,
        services,
        skills,
        work_type,
        work_area,
        salary_min: typeof salary_min === "number" ? salary_min : null,
        salary_max: typeof salary_max === "number" ? salary_max : null,
        worker_type,
        partner_name,
        photo_url,
        aadhaar_url,
      },
      errors,
      warnings,
      unknownSkills,
      isValid: errors.length === 0,
    };
  });

  return {
    rows,
    validCount: rows.filter((r) => r.isValid).length,
    errorCount: rows.filter((r) => !r.isValid).length,
    totalUnknownSkills: rows.reduce((s, r) => s + r.unknownSkills.length, 0),
    missingColumns,
    extraColumns,
  };
}

// ---------- Insert ----------
export interface ImportResult {
  inserted: number;
  failed: { rowNumber: number; message: string }[];
  suggestionsLogged: number;
}

export async function importValidRows(rows: ParsedRow[]): Promise<ImportResult> {
  const valid = rows.filter((r) => r.isValid);
  const failed: ImportResult["failed"] = [];
  let inserted = 0;

  // Collect unique unknown skills → field_suggestions
  const suggestionMap = new Map<string, { service: ServiceType; name: string }>();
  valid.forEach((r) =>
    r.unknownSkills.forEach((u) => {
      suggestionMap.set(`${u.service}::${u.name.toLowerCase()}`, u);
    })
  );

  let suggestionsLogged = 0;
  if (suggestionMap.size > 0) {
    const payload = Array.from(suggestionMap.values()).map((u) => ({
      field_name: `skill:${u.service}`,
      value: u.name,
      created_by: "CSV Import",
      status: "pending",
    }));
    const { error } = await supabase
      .from("field_suggestions")
      .insert(payload as any);
    if (!error) suggestionsLogged = payload.length;
  }

  for (const r of valid) {
    const documents: { type: string; url: string; name: string }[] = [];
    if (r.data.photo_url)
      documents.push({ type: "photo", url: r.data.photo_url, name: "photo" });
    if (r.data.aadhaar_url)
      documents.push({ type: "aadhaar_front", url: r.data.aadhaar_url, name: "aadhaar" });

    const insertData: any = {
      name: r.data.name,
      phone: r.data.phone,
      services: r.data.services,
      primary_service: r.data.services[0] || null,
      skills: r.data.skills,
      work_type: r.data.work_type || "full_time",
      work_area: r.data.work_area || "Not specified",
      current_address: r.data.work_area || "Not specified",
      salary_min: r.data.salary_min,
      salary_max: r.data.salary_max,
      salary_expectation: r.data.salary_max,
      worker_type: r.data.worker_type,
      partner_name: r.data.partner_name,
      photo_url: r.data.photo_url,
      documents,
      lead_source: "other",
      gender: r.data.worker_type === "single_male" ? "male" : "female",
    };

    const { error } = await supabase.from("maids").insert(insertData);
    if (error) {
      failed.push({ rowNumber: r.rowNumber, message: error.message });
    } else {
      inserted++;
    }
  }

  return { inserted, failed, suggestionsLogged };
}

// ---------- Template ----------
export function buildTemplateCSV(): string {
  const header = IMPORT_COLUMNS.join(",");
  const sample1 = [
    "Sunita Devi",
    "9876543210",
    "house_maid|cook",
    "Bathroom Cleaning|Floor Cleaning (Mopping)|Dusting",
    "Daal|Rice|Roti / Chapati",
    "",
    "",
    "full_time",
    "Andheri",
    "12000",
    "16000",
    "single_female",
    "",
    "https://example.com/photo.jpg",
    "https://example.com/aadhaar.jpg",
  ]
    .map((v) => (v.includes(",") ? `"${v}"` : v))
    .join(",");
  const sample2 = [
    "Ravi & Meera",
    "9876501234",
    "cook|house_maid",
    "Bathroom Cleaning|Dusting",
    "Daal|Sabji|Pulao / Biryani",
    "",
    "",
    "live_in",
    "Bandra",
    "30000",
    "40000",
    "couple",
    "Meera",
    "",
    "",
  ]
    .map((v) => (v.includes(",") ? `"${v}"` : v))
    .join(",");
  return [header, sample1, sample2].join("\n");
}
