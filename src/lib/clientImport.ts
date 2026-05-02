import Papa from "papaparse";
import { supabase } from "@/integrations/supabase/client";
import { ServiceType, SERVICE_LABELS } from "@/types/maid";
import { loadGlobalMapper, logImport } from "./importGlobals";

// ---------- Strict schema ----------
export const CLIENT_IMPORT_COLUMNS = [
  "client_name",
  "phone",
  "requirement_service",
  "required_skills_house_maid",
  "required_skills_cook",
  "required_skills_babysitter",
  "required_skills_patient_care",
  "budget_min",
  "budget_max",
  "location",
  "urgency",
  "lead_source",
  "work_type",
  "hours_needed",
  "payment_screenshot_url",
  "contract_document_url",
] as const;

export type ClientImportColumn = (typeof CLIENT_IMPORT_COLUMNS)[number];

export const VALID_REQ_SERVICES: ServiceType[] = [
  "house_maid",
  "cook",
  "babysitter",
  "patient_care",
];

export const VALID_URGENCY = ["urgent", "normal", "flexible"] as const;
export const VALID_CLIENT_WORK_TYPES = ["full_time", "part_time", "live_in"] as const;

const SKILL_COL_TO_SERVICE: Record<string, ServiceType> = {
  required_skills_house_maid: "house_maid",
  required_skills_cook: "cook",
  required_skills_babysitter: "babysitter",
  required_skills_patient_care: "patient_care",
};

// ---------- Types ----------
export interface RawRow {
  [key: string]: string | undefined;
}

export interface ParsedClientRow {
  rowNumber: number;
  raw: RawRow;
  data: {
    client_name: string;
    phone: string;
    phone_original?: string;
    requirement_service: ServiceType | null;
    skills: Partial<Record<ServiceType, string[]>>;
    budget_min: number | null;
    budget_max: number | null;
    location: string;
    urgency: string;
    lead_source: string | null;
    work_type: string;
    hours_needed: string;
    payment_screenshot_url: string | null;
    contract_document_url: string | null;
  };
  errors: string[];
  warnings: string[];
  unknownSkills: { service: ServiceType; name: string }[];
  isValid: boolean;
}

export interface ClientParseSummary {
  rows: ParsedClientRow[];
  validCount: number;
  errorCount: number;
  totalUnknownSkills: number;
  missingColumns: string[];
  extraColumns: string[];
}

// ---------- Helpers ----------
import { normalizeIndianPhone } from "./phoneNormalize";
const normPhone = (v: string): string => normalizeIndianPhone(v).clean;
const isUrl = (v: string): boolean => {
  if (!v) return false;
  try {
    const u = new URL(v);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
};

const splitPipe = (v?: string): string[] =>
  (v || "")
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);

const parseInt0 = (v?: string): number | null => {
  const t = (v || "").trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : NaN;
};

// ---------- Parse + Validate ----------
export async function parseAndValidateClientCSV(file: File): Promise<ClientParseSummary> {
  const raw = await new Promise<RawRow[]>((resolve, reject) => {
    Papa.parse<RawRow>(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim(),
      complete: (res) => resolve(res.data || []),
      error: (e) => reject(e),
    });
  });
  return validateClientRows(raw);
}

export async function validateClientRows(raw: RawRow[]): Promise<ClientParseSummary> {

  const REQUIRED_COLUMNS: ClientImportColumn[] = [
    "client_name",
    "phone",
    "requirement_service",
    "budget_min",
    "budget_max",
    "location",
  ];
  const headers = raw.length > 0 ? Object.keys(raw[0]) : [];
  const missingColumns = REQUIRED_COLUMNS.filter((c) => !headers.includes(c));
  const extraColumns = headers.filter(
    (h) => !CLIENT_IMPORT_COLUMNS.includes(h as ClientImportColumn)
  );

  const { data: knownSkills } = await supabase
    .from("custom_skills")
    .select("name, service_type")
    .eq("is_active", true);

  const knownSet = new Set(
    (knownSkills || []).map(
      (s: any) => `${s.service_type}::${s.name.toLowerCase()}`
    )
  );

  // Pre-fetch existing (phone, services_needed) for duplicate detection
  const phones = Array.from(
    new Set(
      raw
        .map((r) => normPhone((r.phone || "").trim()))
        .filter((p) => /^[6-9]\d{9}$/.test(p))
    )
  );
  const dupPairs = new Set<string>(); // `${phone}::${service}`
  if (phones.length > 0) {
    const { data: existing } = await supabase
      .from("clients")
      .select("phone, services_needed")
      .in("phone", phones);
    (existing || []).forEach((c: any) => {
      (c.services_needed || []).forEach((s: string) =>
        dupPairs.add(`${c.phone}::${s}`)
      );
    });
  }

  // Track in-file duplicates too
  const seenInFile = new Set<string>();

  const rows: ParsedClientRow[] = raw.map((r, idx) => {
    const errors: string[] = [];
    const warnings: string[] = [];
    const unknownSkills: ParsedClientRow["unknownSkills"] = [];

    const client_name = (r.client_name || "").trim();
    if (!client_name) warnings.push("Client name is missing (recommended)");
    if (client_name.length > 100) errors.push("client_name too long (max 100)");

    const phoneRaw = (r.phone || "").trim();
    const phoneNorm = normalizeIndianPhone(phoneRaw);
    const phone = phoneNorm.clean;
    if (!phoneRaw) {
      errors.push("phone is required");
    } else if (!phoneNorm.valid) {
      errors.push("Invalid Indian mobile number (must be 10 digits starting with 6–9)");
    } else if (phoneNorm.hadCountryCode) {
      warnings.push("Detected Indian country code (+91). Automatically converted to 10-digit format.");
    }

    // Service (single)
    const svcRaw = (r.requirement_service || "").trim();
    let requirement_service: ServiceType | null = null;
    if (!svcRaw) {
      errors.push("requirement_service is required");
    } else if (!VALID_REQ_SERVICES.includes(svcRaw as ServiceType)) {
      errors.push(
        `Invalid requirement_service "${svcRaw}". Allowed: ${VALID_REQ_SERVICES.join(", ")}`
      );
    } else {
      requirement_service = svcRaw as ServiceType;
    }

    // Skills per service column
    const skills: Partial<Record<ServiceType, string[]>> = {};
    Object.entries(SKILL_COL_TO_SERVICE).forEach(([col, svc]) => {
      const list = splitPipe(r[col]);
      if (list.length === 0) return;
      if (requirement_service !== svc) {
        warnings.push(
          `Skills provided for "${SERVICE_LABELS[svc]}" but it isn't the selected requirement_service — ignored`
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

    // Budget
    const budget_min = parseInt0(r.budget_min);
    const budget_max = parseInt0(r.budget_max);
    if (Number.isNaN(budget_min as number)) errors.push("budget_min is not a valid number");
    if (Number.isNaN(budget_max as number)) errors.push("budget_max is not a valid number");
    if (
      typeof budget_min === "number" &&
      typeof budget_max === "number" &&
      budget_min > budget_max
    ) {
      errors.push("budget_min cannot be greater than budget_max");
    }

    const location = (r.location || "").trim();
    if (!location) errors.push("location is required");

    let urgency = (r.urgency || "").trim().toLowerCase() || "normal";
    if (!VALID_URGENCY.includes(urgency as any)) {
      errors.push(`Invalid urgency "${urgency}". Allowed: ${VALID_URGENCY.join(", ")}`);
    }

    const lead_source = (r.lead_source || "").trim() || null;

    // Work type
    const work_type = ((r.work_type || "").trim() || "full_time").toLowerCase();
    if (!VALID_CLIENT_WORK_TYPES.includes(work_type as any)) {
      errors.push(
        `Invalid work_type "${work_type}". Allowed: ${VALID_CLIENT_WORK_TYPES.join(", ")}`
      );
    }

    // Hours needed (free text — typically "8", "12", "24")
    const hours_needed = (r.hours_needed || "").trim() || "8";

    // Duplicate check (phone + service) → warning, not error
    if (phone && requirement_service) {
      const key = `${phone}::${requirement_service}`;
      if (dupPairs.has(key)) {
        warnings.push(
          `Possible duplicate: client with phone ${phone} already has "${SERVICE_LABELS[requirement_service]}"`
        );
      } else if (seenInFile.has(key)) {
        warnings.push(
          `Possible duplicate within this file: phone ${phone} + "${SERVICE_LABELS[requirement_service]}" repeated`
        );
      }
      seenInFile.add(key);
    }

    // Media URLs (invalid → warning + skip; future-ready for direct uploads)
    let payment_screenshot_url = (r.payment_screenshot_url || "").trim() || null;
    if (payment_screenshot_url && !isUrl(payment_screenshot_url)) {
      warnings.push("payment_screenshot_url is not a valid http(s) URL — skipped");
      payment_screenshot_url = null;
    }
    let contract_document_url = (r.contract_document_url || "").trim() || null;
    if (contract_document_url && !isUrl(contract_document_url)) {
      warnings.push("contract_document_url is not a valid http(s) URL — skipped");
      contract_document_url = null;
    }

    return {
      rowNumber: idx + 2,
      raw: r,
      data: {
        client_name,
        phone,
        phone_original: phoneRaw,
        requirement_service,
        skills,
        budget_min: typeof budget_min === "number" ? budget_min : null,
        budget_max: typeof budget_max === "number" ? budget_max : null,
        location,
        urgency,
        lead_source,
        work_type,
        hours_needed,
        payment_screenshot_url,
        contract_document_url,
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
export interface ClientImportResult {
  inserted: number;
  updated: number;
  skipped: number;
  requirementsCreated: number;
  failed: { rowNumber: number; message: string }[];
  suggestionsLogged: number;
}

export type DuplicateMode = "update" | "skip" | "create";

export async function importValidClientRows(
  rows: ParsedClientRow[],
  options: { duplicateMode?: DuplicateMode } = {}
): Promise<ClientImportResult> {
  const duplicateMode: DuplicateMode = options.duplicateMode || "update";
  const valid = rows.filter((r) => r.isValid);
  const failed: ClientImportResult["failed"] = [];
  let inserted = 0;
  let updated = 0;
  let skipped = 0;
  let requirementsCreated = 0;

  // Global mapper for area canonicalization + suggestion logging.
  const mapper = await loadGlobalMapper();

  // Pre-fetch existing clients by phone for UPSERT behavior.
  const phones = Array.from(new Set(valid.map((r) => r.data.phone).filter(Boolean)));
  const existingByPhone = new Map<string, string>(); // phone -> client id
  if (phones.length > 0) {
    const { data: existing } = await supabase
      .from("clients")
      .select("id, phone")
      .in("phone", phones);
    (existing || []).forEach((c: any) => existingByPhone.set(c.phone, c.id));
  }

  // Suggestions for unknown skills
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
    const { error } = await supabase.from("field_suggestions").insert(payload as any);
    if (!error) suggestionsLogged = payload.length;
  }

  for (const r of valid) {
    const d = r.data;

    // Canonicalize location against global areas; record unknowns as suggestions.
    let location = d.location;
    if (location) {
      const canonical = mapper.resolve("area", location);
      if (canonical) location = canonical;
      else mapper.recordUnknown("area", location);
    }

    const clientPayload: any = {
      client_name: d.client_name,
      phone: d.phone,
      location,
      services_needed: d.requirement_service ? [d.requirement_service] : [],
      primary_service: d.requirement_service,
      budget_min: d.budget_min ?? 0,
      budget_max: d.budget_max ?? 0,
      hours_needed: d.hours_needed || "8",
      work_type: d.work_type || "full_time",
      lead_source: d.lead_source || undefined,
      payment_screenshot_url: d.payment_screenshot_url || undefined,
      contract_document_url: d.contract_document_url || undefined,
      status: "open",
      pipeline_stage: "fresh",
    };

    let clientId: string | null = null;
    const existingId = existingByPhone.get(d.phone);
    if (existingId) {
      if (duplicateMode === "skip") {
        skipped++;
        continue;
      }
      if (duplicateMode === "create") {
        const { data: clientRow, error: clientErr } = await supabase
          .from("clients")
          .insert(clientPayload)
          .select("id, phone")
          .single();
        if (clientErr || !clientRow) {
          failed.push({
            rowNumber: r.rowNumber,
            message: clientErr?.message || "Client insert failed",
          });
          continue;
        }
        clientId = clientRow.id;
        inserted++;
      } else {
        // default: update existing client by phone (don't reset status/pipeline).
        const { status: _s, pipeline_stage: _p, ...updatePayload } = clientPayload;
        const { error: updErr } = await supabase
          .from("clients")
          .update(updatePayload)
          .eq("id", existingId);
        if (updErr) {
          failed.push({ rowNumber: r.rowNumber, message: updErr.message });
          continue;
        }
        clientId = existingId;
        updated++;
      }
    } else {
      const { data: clientRow, error: clientErr } = await supabase
        .from("clients")
        .insert(clientPayload)
        .select("id, phone")
        .single();
      if (clientErr || !clientRow) {
        failed.push({
          rowNumber: r.rowNumber,
          message: clientErr?.message || "Client insert failed",
        });
        continue;
      }
      clientId = clientRow.id;
      inserted++;
      existingByPhone.set(d.phone, clientRow.id);
    }

    // Insert requirement linked to client (always added — represents a new ask).
    if (clientId && d.requirement_service) {
      const reqPayload: any = {
        client_id: clientId,
        service_type: d.requirement_service,
        location: location || d.location,
        budget_min: d.budget_min ?? 0,
        budget_max: d.budget_max ?? 0,
        hours_needed: d.hours_needed || "8",
        work_type: d.work_type || "full_time",
        urgency: d.urgency,
        skills: d.skills,
        status: "open",
        pipeline_stage: "Fresh",
      };
      const { error: reqErr } = await supabase.from("client_requirements").insert(reqPayload);
      if (reqErr) {
        failed.push({
          rowNumber: r.rowNumber,
          message: `Client saved, requirement failed: ${reqErr.message}`,
        });
      } else {
        requirementsCreated++;
      }
    }
  }

  suggestionsLogged += await mapper.flushSuggestions("CSV Import - Clients");

  await logImport({
    entity: "client",
    rows_total: rows.length,
    rows_success: inserted + updated,
    rows_failed: failed.length,
    rows_updated: updated,
    suggestions_logged: suggestionsLogged,
    created_by: "CSV Import",
    notes: `${inserted} new, ${updated} updated, ${skipped} skipped, ${requirementsCreated} requirements (mode: ${duplicateMode})`,
  });

  return { inserted, updated, skipped, requirementsCreated, failed, suggestionsLogged };
}

// ---------- Template ----------
export function buildClientTemplateCSV(): string {
  const header = CLIENT_IMPORT_COLUMNS.join(",");
  const csvRow = (vals: string[]): string =>
    vals
      .map((v) => (v.includes(",") || v.includes('"') ? `"${v.replace(/"/g, '""')}"` : v))
      .join(",");

  const sample1 = csvRow([
    "Rohit Sharma",
    "9876501234",
    "house_maid",
    "Bathroom Cleaning|Floor Cleaning (Mopping)|Dusting",
    "",
    "",
    "",
    "10000",
    "15000",
    "Andheri",
    "urgent",
    "Referral",
    "full_time",
    "8",
    "https://example.com/payment.jpg",
    "https://example.com/contract.pdf",
  ]);
  const sample2 = csvRow([
    "Priya Mehta",
    "9123456780",
    "cook",
    "",
    "Daal|Rice|Roti / Chapati",
    "",
    "",
    "12000",
    "18000",
    "Bandra",
    "normal",
    "Instagram",
    "live_in",
    "24",
    "",
    "",
  ]);

  return [header, sample1, sample2].join("\n");
}
