import Papa from "papaparse";
import { supabase } from "@/integrations/supabase/client";
import { ServiceType, SERVICE_LABELS } from "@/types/maid";
import { loadGlobalMapper, logImport } from "./importGlobals";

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
  "skills_partner_house_maid",
  "skills_partner_cook",
  "skills_partner_babysitter",
  "skills_partner_patient_care",
  "languages",
  "experience_years",
  "available_now",
  "available_from",
  "pet_friendly",
  "pet_types_handled",
  "photo_url",
  "aadhaar_url",
  "document_url",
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

const PARTNER_SKILL_COL_TO_SERVICE: Record<string, ServiceType> = {
  skills_partner_house_maid: "house_maid",
  skills_partner_cook: "cook",
  skills_partner_babysitter: "babysitter",
  skills_partner_patient_care: "patient_care",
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
    phone_original?: string;
    services: ServiceType[];
    skills: Partial<Record<ServiceType, string[]>>;
    work_type: string | null;
    work_area: string | null;
    salary_min: number | null;
    salary_max: number | null;
    worker_type: string;
    partner_name: string | null;
    partner_skills_detailed: Partial<Record<ServiceType, string[]>>;
    languages: string[];
    experience_years: number | null;
    available_now: boolean | null;
    available_from: string | null; // ISO date
    pet_friendly: boolean | null;
    pet_types_handled: string[];
    photo_url: string | null;
    aadhaar_url: string | null;
    document_url: string | null;
  };
  errors: string[];
  warnings: string[];
  unknownSkills: { service: ServiceType; name: string; partner?: boolean }[];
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

import { normalizeIndianPhone } from "./phoneNormalize";

const splitPipe = (v?: string): string[] =>
  (v || "")
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);

const parseBool = (v?: string): boolean | null => {
  const t = (v || "").trim().toLowerCase();
  if (!t) return null;
  if (["true", "yes", "y", "1"].includes(t)) return true;
  if (["false", "no", "n", "0"].includes(t)) return false;
  return undefined as any; // signal invalid
};

const parseDate = (v?: string): { value: string | null; valid: boolean } => {
  const t = (v || "").trim();
  if (!t) return { value: null, valid: true };
  // Accept YYYY-MM-DD or DD/MM/YYYY or DD-MM-YYYY
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  if (iso.test(t)) {
    const d = new Date(t);
    return { value: isNaN(d.getTime()) ? null : t, valid: !isNaN(d.getTime()) };
  }
  const m = t.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
  if (m) {
    const [, dd, mm, yyyy] = m;
    const iso2 = `${yyyy}-${mm}-${dd}`;
    const d = new Date(iso2);
    return { value: isNaN(d.getTime()) ? null : iso2, valid: !isNaN(d.getTime()) };
  }
  return { value: null, valid: false };
};

const parseInt0 = (v?: string): number | null => {
  const t = (v || "").trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : NaN;
};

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
  return validateMaidRows(raw);
}

// Validate already-parsed rows (used by the field-mapping step which
// remaps CSV headers to canonical field names before calling here).
export async function validateMaidRows(raw: RawRow[]): Promise<ParseSummary> {
  // Header check — only the originally-required columns are mandatory.
  // New columns are optional, so don't fail older templates.
  const REQUIRED_COLUMNS: ImportColumn[] = [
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
  ];
  const headers = raw.length > 0 ? Object.keys(raw[0]) : [];
  const missingColumns = REQUIRED_COLUMNS.filter((c) => !headers.includes(c));
  const extraColumns = headers.filter(
    (h) => !IMPORT_COLUMNS.includes(h as ImportColumn)
  );

  // Load known skills for soft matching (used for both maid + partner)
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
    const unknownSkills: ParsedRow["unknownSkills"] = [];

    const name = (r.name || "").trim();
    if (!name) warnings.push("Name is missing (recommended)");
    if (name.length > 100) errors.push("Name too long (max 100)");

    const phoneRaw = (r.phone || "").trim();
    const phoneNorm = normalizeIndianPhone(phoneRaw);
    const phone = phoneNorm.clean;
    if (!phoneRaw) {
      errors.push("Phone is required");
    } else if (!phoneNorm.valid) {
      errors.push("Invalid Indian mobile number (must be 10 digits starting with 6–9)");
    } else if (phoneNorm.hadCountryCode) {
      warnings.push("Detected Indian country code (+91). Automatically converted to 10-digit format.");
    }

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

    // Partner skills
    const partner_skills_detailed: Partial<Record<ServiceType, string[]>> = {};
    Object.entries(PARTNER_SKILL_COL_TO_SERVICE).forEach(([col, svc]) => {
      const list = splitPipe(r[col]);
      if (list.length === 0) return;
      if (worker_type !== "couple") {
        warnings.push(
          `Partner skills provided ("${col}") but worker_type is not couple — ignored`
        );
        return;
      }
      if (!services.includes(svc)) {
        warnings.push(
          `Partner skills for "${SERVICE_LABELS[svc]}" but service not selected — ignored`
        );
        return;
      }
      partner_skills_detailed[svc] = list;
      list.forEach((skillName) => {
        if (!knownSet.has(`${svc}::${skillName.toLowerCase()}`)) {
          unknownSkills.push({ service: svc, name: skillName, partner: true });
        }
      });
    });

    // Salary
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

    // Languages
    const languages = splitPipe(r.languages);

    // Experience
    const experience_years = parseInt0(r.experience_years);
    if (Number.isNaN(experience_years as number))
      errors.push("experience_years is not a valid number");
    if (typeof experience_years === "number" && experience_years > 80)
      errors.push("experience_years seems too large (max 80)");

    // Availability
    const available_now = parseBool(r.available_now);
    if (available_now === undefined)
      errors.push("available_now must be true/false (or yes/no, 1/0)");
    const availFrom = parseDate(r.available_from);
    if (!availFrom.valid)
      errors.push("available_from must be YYYY-MM-DD or DD/MM/YYYY");

    // Pets
    const pet_friendly = parseBool(r.pet_friendly);
    if (pet_friendly === undefined)
      errors.push("pet_friendly must be true/false (or yes/no, 1/0)");
    const pet_types_handled = splitPipe(r.pet_types_handled);
    if (pet_friendly === false && pet_types_handled.length > 0) {
      warnings.push("pet_types_handled provided but pet_friendly is false — kept");
    }

    // URLs (invalid → warning + skip; future-ready: same column may later accept upload tokens)
    let photo_url = (r.photo_url || "").trim() || null;
    if (photo_url && !isUrl(photo_url)) {
      warnings.push(`photo_url is not a valid http(s) URL — skipped`);
      photo_url = null;
    }
    let aadhaar_url = (r.aadhaar_url || "").trim() || null;
    if (aadhaar_url && !isUrl(aadhaar_url)) {
      warnings.push(`aadhaar_url is not a valid http(s) URL — skipped`);
      aadhaar_url = null;
    }
    let document_url = (r.document_url || "").trim() || null;
    if (document_url && !isUrl(document_url)) {
      warnings.push(`document_url is not a valid http(s) URL — skipped`);
      document_url = null;
    }

    const work_area = (r.work_area || "").trim() || null;

    return {
      rowNumber: idx + 2,
      raw: r,
      data: {
        name,
        phone,
        phone_original: phoneRaw,
        services,
        skills,
        work_type,
        work_area,
        salary_min: typeof salary_min === "number" ? salary_min : null,
        salary_max: typeof salary_max === "number" ? salary_max : null,
        worker_type,
        partner_name,
        partner_skills_detailed,
        languages,
        experience_years:
          typeof experience_years === "number" ? experience_years : null,
        available_now: available_now === undefined ? null : available_now,
        available_from: availFrom.value,
        pet_friendly: pet_friendly === undefined ? null : pet_friendly,
        pet_types_handled,
        photo_url,
        aadhaar_url,
        document_url,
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
  updated: number;
  skipped: number;
  failed: { rowNumber: number; message: string }[];
  suggestionsLogged: number;
}

export type DuplicateMode = "update" | "skip" | "create";

export async function importValidRows(
  rows: ParsedRow[],
  options: { duplicateMode?: DuplicateMode } = {}
): Promise<ImportResult> {
  const duplicateMode: DuplicateMode = options.duplicateMode || "update";
  const valid = rows.filter((r) => r.isValid);
  const failed: ImportResult["failed"] = [];
  let inserted = 0;
  let updated = 0;
  let skipped = 0;

  // Load global mapper (areas/religions/cuisines) for canonicalization + suggestions.
  const mapper = await loadGlobalMapper();

  // Pre-fetch existing maids by phone so we can UPSERT instead of duplicate.
  const phones = Array.from(new Set(valid.map((r) => r.data.phone).filter(Boolean)));
  const existingByPhone = new Map<string, string>(); // phone -> id
  if (phones.length > 0) {
    const { data: existing } = await supabase
      .from("maids")
      .select("id, phone")
      .in("phone", phones);
    (existing || []).forEach((m: any) => existingByPhone.set(m.phone, m.id));
  }

  // Collect unique unknown skills → field_suggestions
  const suggestionMap = new Map<string, { service: ServiceType; name: string }>();
  valid.forEach((r) =>
    r.unknownSkills.forEach((u) => {
      suggestionMap.set(`${u.service}::${u.name.toLowerCase()}`, {
        service: u.service,
        name: u.name,
      });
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
    if (r.data.document_url)
      documents.push({ type: "other", url: r.data.document_url, name: "document" });

    // Canonicalize work_area against global areas table; record unknowns as suggestions.
    let work_area = r.data.work_area;
    if (work_area) {
      const canonical = mapper.resolve("area", work_area);
      if (canonical) {
        work_area = canonical;
      } else {
        mapper.recordUnknown("area", work_area);
      }
    }

    const insertData: any = {
      name: r.data.name,
      phone: r.data.phone,
      services: r.data.services,
      primary_service: r.data.services[0] || null,
      skills: r.data.skills,
      work_type: r.data.work_type || "full_time",
      work_area: work_area || "Not specified",
      current_address: work_area || "Not specified",
      salary_min: r.data.salary_min,
      salary_max: r.data.salary_max,
      salary_expectation: r.data.salary_max,
      worker_type: r.data.worker_type,
      partner_name: r.data.partner_name,
      partner_skills_detailed:
        r.data.worker_type === "couple" ? r.data.partner_skills_detailed : {},
      languages: r.data.languages,
      experience_years: r.data.experience_years,
      photo_url: r.data.photo_url,
      documents,
      lead_source: "other",
      gender: r.data.worker_type === "single_male" ? "male" : "female",
      pet_friendly: r.data.pet_friendly === null ? false : r.data.pet_friendly,
      pet_types_handled: r.data.pet_types_handled,
    };

    if (r.data.available_now !== null) insertData.available_now = r.data.available_now;
    if (r.data.available_from) insertData.available_from = r.data.available_from;

    const existingId = existingByPhone.get(r.data.phone);
    if (existingId) {
      if (duplicateMode === "skip") {
        skipped++;
        continue;
      }
      if (duplicateMode === "create") {
        // Force-insert a new record even though phone exists.
        const { data, error } = await supabase
          .from("maids")
          .insert(insertData)
          .select("id, phone")
          .single();
        if (error) failed.push({ rowNumber: r.rowNumber, message: error.message });
        else inserted++;
        continue;
      }
      // default: update existing
      const { error } = await supabase.from("maids").update(insertData).eq("id", existingId);
      if (error) {
        failed.push({ rowNumber: r.rowNumber, message: error.message });
      } else {
        updated++;
      }
    } else {
      const { data, error } = await supabase
        .from("maids")
        .insert(insertData)
        .select("id, phone")
        .single();
      if (error) {
        failed.push({ rowNumber: r.rowNumber, message: error.message });
      } else {
        inserted++;
        if (data?.id && data?.phone) existingByPhone.set(data.phone, data.id);
      }
    }
  }

  // Flush global-value suggestions (areas) after the run.
  suggestionsLogged += await mapper.flushSuggestions("CSV Import - Maids");

  await logImport({
    entity: "maid",
    rows_total: rows.length,
    rows_success: inserted + updated,
    rows_failed: failed.length,
    rows_updated: updated,
    suggestions_logged: suggestionsLogged,
    created_by: "CSV Import",
    notes: `${inserted} new, ${updated} updated, ${skipped} skipped (mode: ${duplicateMode})`,
  });

  return { inserted, updated, skipped, failed, suggestionsLogged };
}

// ---------- Template ----------
export function buildTemplateCSV(): string {
  const header = IMPORT_COLUMNS.join(",");

  const csvRow = (vals: string[]): string =>
    vals
      .map((v) => (v.includes(",") || v.includes('"') ? `"${v.replace(/"/g, '""')}"` : v))
      .join(",");

  // Order MUST match IMPORT_COLUMNS exactly
  const sample1 = csvRow([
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
    "", // skills_partner_house_maid
    "", // skills_partner_cook
    "", // skills_partner_babysitter
    "", // skills_partner_patient_care
    "Hindi|Marathi|English",
    "5",
    "true",
    "",
    "true",
    "Dog|Cat",
    "https://example.com/photo.jpg",
    "https://example.com/aadhaar.jpg",
    "https://example.com/police_verification.pdf",
  ]);

  const sample2 = csvRow([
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
    "Bathroom Cleaning|Floor Cleaning (Mopping)", // partner house_maid
    "Daal|Rice", // partner cook
    "",
    "",
    "Hindi|English",
    "8",
    "false",
    "2026-06-01",
    "false",
    "",
    "",
    "",
    "",
  ]);

  return [header, sample1, sample2].join("\n");
}
