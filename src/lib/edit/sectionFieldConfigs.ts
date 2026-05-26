// PHASE EDIT.1 — Section editor field configs (pilot)
// Drives FieldEditor inputs + validation. Reuses filter registry where
// possible (vocabSource, type) so future migrations stay DRY.
// Validators mirror the registration-form rules (sync + async duplicate
// checks against maids/clients tables, with self-exclusion via ctx.recordId).

import { maidsRegistry } from "@/lib/filters/registries/maidsRegistry";
import type { Validator } from "./editEngine";
import { supabase } from "@/integrations/supabase/client";

/* ──────────────────────────────────────────────────────────────────────── */
/* Shared validators (parity with registration)                             */
/* ──────────────────────────────────────────────────────────────────────── */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const emailFormat: Validator = (v) => {
  if (!v) return null;
  return EMAIL_RE.test(String(v).trim()) ? null : "Enter a valid email";
};

/** Async cross-table duplicate email check (maids + clients), excluding self. */
const emailDuplicate: Validator = async (v, _all, ctx) => {
  if (!v) return null;
  const e = String(v).trim().toLowerCase();
  if (!EMAIL_RE.test(e)) return null;
  const selfId = ctx?.recordId;
  const [maidRes, clientRes] = await Promise.all([
    supabase.from("maids").select("id, name").ilike("email", e).is("deleted_at", null).limit(3),
    supabase.from("clients").select("id, client_name").ilike("email", e).is("deleted_at", null).limit(3),
  ]);
  const maidHit = (maidRes.data || []).find((r: any) => r.id !== selfId);
  if (maidHit) return `Email already used by maid: ${(maidHit as any).name}`;
  const clientHit = (clientRes.data || []).find((r: any) => r.id !== selfId);
  if (clientHit) return `Email already used by client: ${(clientHit as any).client_name}`;
  return null;
};

/** Alternate phone: format check + duplicate against primary phones across tables. */
const altPhoneDuplicate: Validator = async (v, all, ctx) => {
  if (!v) return null;
  const d = String(v).replace(/\D/g, "");
  if (d.length !== 10) return null;
  // also block if it equals the record's own primary phone
  if (all?.phone && String(all.phone).replace(/\D/g, "") === d) {
    return "Alternate phone cannot be same as primary phone";
  }
  return phoneDuplicate(d, all, ctx);
};

const pincode6: Validator = (v) => {
  if (!v) return null;
  return /^\d{6}$/.test(String(v).trim()) ? null : "Pincode must be 6 digits";
};

const phone10: Validator = (v) => {
  if (!v) return null;
  const d = String(v).replace(/\D/g, "");
  return d.length === 10 ? null : "Phone must be 10 digits";
};

/** Async cross-table duplicate phone check (maids + clients), excluding self. */
const phoneDuplicate: Validator = async (v, _all, ctx) => {
  if (!v) return null;
  const d = String(v).replace(/\D/g, "");
  if (d.length !== 10) return null;
  const selfId = ctx?.recordId;
  const [maidRes, clientRes] = await Promise.all([
    supabase.from("maids").select("id, name").eq("phone", d).is("deleted_at", null).limit(3),
    supabase.from("clients").select("id, client_name").eq("phone", d).is("deleted_at", null).limit(3),
  ]);
  const maidHit = (maidRes.data || []).find((r: any) => r.id !== selfId);
  if (maidHit) return `Phone already used by maid: ${(maidHit as any).name}`;
  const clientHit = (clientRes.data || []).find((r: any) => r.id !== selfId);
  if (clientHit) return `Phone already used by client: ${(clientHit as any).client_name}`;
  return null;
};

const aadhaar12: Validator = (v) => {
  if (!v) return null;
  const d = String(v).replace(/\D/g, "");
  return d.length === 12 ? null : "Aadhaar must be 12 digits";
};

const aadhaarDuplicate: Validator = async (v, _all, ctx) => {
  if (!v) return null;
  const d = String(v).replace(/\D/g, "");
  if (d.length !== 12) return null;
  const selfId = ctx?.recordId;
  const { data } = await supabase
    .from("maids")
    .select("id, name")
    .or(`aadhaar_number.eq.${d},partner_aadhaar_number.eq.${d}`)
    .is("deleted_at", null)
    .limit(3);
  const hit = (data || []).find((r: any) => r.id !== selfId);
  return hit ? `Aadhaar already exists on: ${(hit as any).name}` : null;
};

/** Run two validators and surface the first failure. */
const compose = (...vs: Validator[]): Validator => async (v, all, ctx) => {
  for (const fn of vs) {
    const msg = await fn(v, all, ctx);
    if (msg) return msg;
  }
  return null;
};

const salaryMaxGteMin: Validator = (v, all) => {
  if (v == null || v === "") return null;
  const min = Number(all.salary_min);
  const max = Number(v);
  if (!Number.isFinite(min) || !Number.isFinite(max)) return null;
  return max >= min ? null : "Max salary must be ≥ min salary";
};
const budgetMaxGteMin: Validator = (v, all) => {
  if (v == null || v === "") return null;
  const min = Number(all.budget_min);
  const max = Number(v);
  if (!Number.isFinite(min) || !Number.isFinite(max)) return null;
  return max >= min ? null : "Max budget must be ≥ min budget";
};
const ageMaxGteMin: Validator = (v, all) => {
  if (v == null || v === "") return null;
  const min = Number(all.pref_age_min);
  const max = Number(v);
  if (!Number.isFinite(min) || !Number.isFinite(max)) return null;
  return max >= min ? null : "Max age must be ≥ min age";
};
const contractEndAfterStart: Validator = (v, all) => {
  if (!v || !all.contract_start_date) return null;
  return new Date(v) >= new Date(all.contract_start_date) ? null : "End date must be after start date";
};


/** Shared hour options — mirrors registration WorkTypeHoursSelector. */
const HOURS_OPTIONS = ["0.5","1","2","3","4","5","6","7","8","9","10","11","12","13","14","15","24"]
  .map((h) => ({ value: h, label: `${h} hrs` }));

export type EditorInputType =
  | "text"
  | "number"
  | "select"
  | "multi_select"
  | "boolean"
  | "date"
  | "chips"
  | "textarea";

export interface EditorFieldConfig {
  /** DB column name on the entity table */
  field: string;
  label: string;
  input: EditorInputType;
  /** Vocab table name (matches useGlobalData) — for select/chips */
  vocabSource?: string;
  /** Optional column filter applied to vocab query (e.g. { category: "availability" }) */
  vocabFilter?: Record<string, any>;
  /** Column to use as the option value (default "name"). Use "id" for FK selects. */
  vocabValueField?: string;
  /** Column to use as the option label (default "name"). */
  vocabLabelField?: string;
  /** Static options fallback */
  options?: { value: string; label: string }[];
  /** Per-field validator */
  validate?: Validator;
  /** Optional help text under the input */
  hint?: string;
  /** Width hint for grid layout */
  span?: 1 | 2;
}

export interface SectionEditConfig {
  entity: "maid" | "client" | "contract" | "requirement";
  sectionKey: string;
  /** Display label in the editor UI */
  title: string;
  /** Subtitle/description */
  description?: string;
  fields: EditorFieldConfig[];
}


/* ──────────────────────────────────────────────────────────────────────── */
/* Pilot: Maid → Personal (identity) section                                */
/* ──────────────────────────────────────────────────────────────────────── */

const maidR = maidsRegistry.fields;

export const maidPersonalSectionConfig: SectionEditConfig = {
  entity: "maid",
  sectionKey: "identity",
  title: "Personal Details",
  description: "Identity information for this maid record.",
  fields: [
    {
      field: "name",
      label: maidR.name.label,
      input: "text",
      span: 2,
      validate: (v) => (!v || !String(v).trim() ? "Name is required" : null),
    },
    {
      field: "gender",
      label: maidR.gender.label,
      input: "select",
      vocabSource: maidR.gender.vocabSource, // "genders"
    },
    {
      field: "age",
      label: maidR.age.label,
      input: "number",
      validate: (v) => {
        if (v == null || v === "") return null;
        const n = Number(v);
        if (Number.isNaN(n)) return "Age must be a number";
        if (n < 16 || n > 80) return "Age must be between 16 and 80";
        return null;
      },
    },
    {
      field: "date_of_birth",
      label: "Date of Birth",
      input: "date",
    },
    {
      field: "marital_status",
      label: maidR.marital_status.label,
      input: "select",
      vocabSource: maidR.marital_status.vocabSource, // "marital_status"
    },
    {
      field: "religion",
      label: maidR.religion.label,
      input: "select",
      vocabSource: maidR.religion.vocabSource, // "religions"
    },
    {
      field: "community",
      label: maidR.community.label,
      input: "select",
      vocabSource: maidR.community.vocabSource, // "communities"
    },
    {
      field: "languages",
      label: maidR.languages.label,
      input: "chips",
      span: 2,
      hint: "Press Enter to add a language",
    },
    {
      field: "phone",
      label: "Phone",
      input: "text",
      validate: compose(phone10, phoneDuplicate),
      hint: "10 digits — checked against maids & clients",
    },
    {
      field: "aadhaar_number",
      label: "Aadhaar No.",
      input: "text",
      validate: compose(aadhaar12, aadhaarDuplicate),
    },
  ],
};

/* ──────────────────────────────────────────────────────────────────────── */
/* Maid → Work & Availability                                               */
/* ──────────────────────────────────────────────────────────────────────── */

export const maidWorkSectionConfig: SectionEditConfig = {
  entity: "maid",
  sectionKey: "work",
  title: "Work & Availability",
  description: "Service, schedule, salary and availability.",
  fields: [
    { field: "primary_service", label: "Primary Service", input: "select", vocabSource: "service_categories" },
    { field: "services", label: "Services", input: "chips", span: 2, hint: "Press Enter to add" },
    { field: "work_type", label: "Primary Work Type", input: "select", vocabSource: "work_types", hint: "Her preferred work arrangement" },
    { field: "acceptable_work_types", label: "Also Accepts (Work Types)", input: "multi_select", vocabSource: "work_types", span: 2, hint: "Other work types she's open to" },
    { field: "work_hours", label: "Primary Hours / Day", input: "select", options: HOURS_OPTIONS },
    { field: "acceptable_work_hours", label: "Also Accepts (Hours)", input: "multi_select", options: HOURS_OPTIONS, span: 2, hint: "Other hour shifts she'll also consider" },
    { field: "experience_years", label: "Experience (years)", input: "number",
      validate: (v) => {
        if (v == null || v === "") return null;
        const n = Number(v);
        if (Number.isNaN(n) || n < 0 || n > 60) return "Experience must be 0–60";
        return null;
      },
    },
    { field: "salary_min", label: "Salary Min (₹)", input: "number" },
    { field: "salary_max", label: "Salary Max (₹)", input: "number", validate: salaryMaxGteMin },
    { field: "salary_negotiable", label: "Salary Negotiable", input: "boolean" },
    { field: "current_salary", label: "Current Salary (₹)", input: "number" },
    // Availability fields moved to dedicated "Availability Lifecycle" section.
    { field: "start_time", label: "Start Time", input: "text", hint: "e.g. 08:00" },
    { field: "end_time", label: "End Time", input: "text", hint: "e.g. 18:00" },
  ],
};

/* ──────────────────────────────────────────────────────────────────────── */
/* Maid → Address & Native                                                  */
/* ──────────────────────────────────────────────────────────────────────── */

export const maidAddressSectionConfig: SectionEditConfig = {
  entity: "maid",
  sectionKey: "address",
  title: "Address & Native",
  description: "Current address and native place.",
  fields: [
    { field: "address_flat", label: "Flat / House No.", input: "text" },
    { field: "address_building", label: "Building", input: "text" },
    { field: "address_landmark", label: "Landmark", input: "text" },
    { field: "address_area", label: "Area", input: "text" },
    { field: "address_city", label: "City", input: "select", vocabSource: "cities" },
    { field: "address_state", label: "State", input: "text" },
    { field: "address_pincode", label: "Pincode", input: "text", validate: pincode6 },
    { field: "work_area", label: "Work Area", input: "text", span: 2 },
    { field: "current_address", label: "Current Address (free text)", input: "textarea", span: 2 },
    { field: "native_place", label: "Native Place", input: "text", span: 2 },
  ],
};

/* ──────────────────────────────────────────────────────────────────────── */
/* Maid → Lead & Source                                                     */
/* ──────────────────────────────────────────────────────────────────────── */

export const maidLeadSectionConfig: SectionEditConfig = {
  entity: "maid",
  sectionKey: "lead",
  title: "Lead & Source",
  description: "How this maid entered the pipeline.",
  fields: [
    { field: "lead_source", label: "Lead Source", input: "select", vocabSource: "lead_sources" },
    { field: "lead_source_detail", label: "Lead Detail", input: "text" },
    { field: "referred_by_name", label: "Referred By", input: "text" },
    { field: "referred_by_phone", label: "Referrer Phone", input: "text" },
    { field: "agency_name", label: "Agency", input: "text" },
    { field: "acquisition_cost", label: "Acquisition Cost (₹)", input: "number" },
  ],
};

/* ──────────────────────────────────────────────────────────────────────── */
/* Maid → Internal Operations                                               */
/* ──────────────────────────────────────────────────────────────────────── */

export const maidOpsSectionConfig: SectionEditConfig = {
  entity: "maid",
  sectionKey: "ops",
  title: "Internal Operations",
  description: "Caller notes and operational flags.",
  fields: [
    { field: "caller_notes", label: "Caller Notes", input: "textarea", span: 2 },
    { field: "pet_friendly", label: "Pet Friendly", input: "boolean" },
    { field: "alt_phone", label: "Alternate Phone", input: "text", validate: compose(phone10, altPhoneDuplicate) },
    { field: "email", label: "Email", input: "text", span: 2, validate: compose(emailFormat, emailDuplicate) },
  ],
};

/* ──────────────────────────────────────────────────────────────────────── */
/* Maid → Availability Lifecycle (Phase 1)                                  */
/* ──────────────────────────────────────────────────────────────────────── */

const AVAILABILITY_STATES = [
  { value: "available_now",  label: "✅ Available Now" },
  { value: "future",         label: "📆 Future (specific date)" },
  { value: "on_job",         label: "💼 Currently On Job" },
  { value: "notice_period",  label: "⏳ Notice Period" },
  { value: "gaav",           label: "🏡 Gaav Gayi" },
  { value: "unreachable",    label: "📵 Unreachable" },
  { value: "not_interested", label: "🚫 Not Interested" },
];

const STATES_REQUIRING_DATE_AND_REASON = new Set(["future", "on_job", "notice_period", "gaav"]);

/** Mirrors the DB validation trigger so the user sees the error before save. */
const availabilityStateValidator: Validator = (v, all) => {
  if (!v) return null;
  if (STATES_REQUIRING_DATE_AND_REASON.has(String(v))) {
    if (!all.available_from) return "Pick an Available-From date for this state";
    if (!all.availability_reason_id) return "Pick an availability reason for this state";
  }
  return null;
};

const availabilityFromValidator: Validator = (v, all) => {
  const state = all.availability_state;
  if (STATES_REQUIRING_DATE_AND_REASON.has(String(state)) && !v) {
    return "Required when state is Future / On Job / Notice / Gaav";
  }
  return null;
};

const availabilityReasonValidator: Validator = (v, all) => {
  const state = all.availability_state;
  if (STATES_REQUIRING_DATE_AND_REASON.has(String(state)) && !v) {
    return "Required when state is Future / On Job / Notice / Gaav";
  }
  return null;
};

export const maidAvailabilitySectionConfig: SectionEditConfig = {
  entity: "maid",
  sectionKey: "availability",
  title: "Availability Lifecycle",
  description: "Operational state, return date and caller follow-up.",
  fields: [
    {
      field: "availability_state",
      label: "Availability State",
      input: "select",
      span: 2,
      options: AVAILABILITY_STATES,
      validate: availabilityStateValidator,
    },
    {
      field: "available_from",
      label: "Available From",
      input: "date",
      validate: availabilityFromValidator,
      hint: "Date she will actually be available to start",
    },
    {
      field: "next_followup_date",
      label: "Next Follow-up Date",
      input: "date",
      hint: "Auto-computed from state; override if needed",
    },
    {
      field: "availability_reason_id",
      label: "Availability Reason",
      input: "select",
      vocabSource: "edit_reasons",
      vocabFilter: { category: "availability" },
      vocabValueField: "id",
      vocabLabelField: "label",
      validate: availabilityReasonValidator,
    },
    {
      field: "availability_note",
      label: "Note",
      input: "textarea",
      span: 2,
      hint: "Free-text context (e.g. 'said she'll call back after Diwali')",
    },
  ],
};

/* ──────────────────────────────────────────────────────────────────────── */
/* Client → Identity & Contact                                              */
/* ──────────────────────────────────────────────────────────────────────── */

export const clientIdentitySectionConfig: SectionEditConfig = {
  entity: "client",
  sectionKey: "identity",
  title: "Identity & Contact",
  description: "Client name, phone and personal details.",
  fields: [
    { field: "client_name", label: "Client Name", input: "text", span: 2,
      validate: (v) => (!v || !String(v).trim() ? "Name is required" : null) },
    { field: "phone", label: "Phone", input: "text",
      validate: compose(
        (v) => (!v ? "Phone is required" : null),
        phone10,
        phoneDuplicate,
      ),
      hint: "10 digits — checked against maids & clients",
    },
    { field: "email", label: "Email", input: "text", validate: compose(emailFormat, emailDuplicate) },
    { field: "date_of_birth", label: "Date of Birth", input: "date" },
    { field: "marriage_anniversary", label: "Anniversary", input: "date" },
    { field: "marital_status", label: "Marital Status", input: "select", vocabSource: "marital_status" },
    { field: "num_persons", label: "Family Members", input: "number" },
    { field: "assigned_to", label: "Assigned To", input: "text" },
  ],
};

/* ──────────────────────────────────────────────────────────────────────── */
/* Client → Address                                                         */
/* ──────────────────────────────────────────────────────────────────────── */

export const clientAddressSectionConfig: SectionEditConfig = {
  entity: "client",
  sectionKey: "address",
  title: "Address",
  description: "Client residence address.",
  fields: [
    { field: "location", label: "Location (short)", input: "text", span: 2 },
    { field: "address_flat", label: "Flat / House No.", input: "text" },
    { field: "address_building", label: "Building", input: "text" },
    { field: "address_landmark", label: "Landmark", input: "text" },
    { field: "address_area", label: "Area", input: "text" },
    { field: "address_city", label: "City", input: "select", vocabSource: "cities" },
    { field: "address_state", label: "State", input: "text" },
    { field: "address_pincode", label: "Pincode", input: "text", validate: pincode6 },
  ],
};

/* ──────────────────────────────────────────────────────────────────────── */
/* Client → Lead & Pipeline                                                 */
/* ──────────────────────────────────────────────────────────────────────── */

export const clientLeadSectionConfig: SectionEditConfig = {
  entity: "client",
  sectionKey: "lead",
  title: "Lead & Pipeline",
  description: "Lead source, pipeline status and scoring.",
  fields: [
    { field: "lead_source", label: "Lead Source", input: "select", vocabSource: "lead_sources" },
    { field: "lead_source_detail", label: "Lead Detail", input: "text" },
    { field: "lead_type", label: "Lead Type", input: "select",
      options: [
        { value: "hot", label: "Hot" },
        { value: "warm", label: "Warm" },
        { value: "cold", label: "Cold" },
        { value: "unknown", label: "Unknown" },
      ] },
    { field: "lead_score", label: "Lead Score (0-10)", input: "number",
      validate: (v) => {
        if (v == null || v === "") return null;
        const n = Number(v);
        if (Number.isNaN(n) || n < 0 || n > 10) return "Score must be 0-10";
        return null;
      } },
    { field: "score_note", label: "Score Note", input: "textarea", span: 2 },
    { field: "pipeline_stage", label: "Pipeline Stage", input: "select", vocabSource: "pipeline_stages" },
    { field: "status", label: "Status", input: "select",
      options: [
        { value: "open", label: "Open" },
        { value: "on_hold", label: "On Hold" },
        { value: "lost", label: "Lost" },
        { value: "closed", label: "Closed" },
      ] },
    { field: "hold_reason", label: "Hold Reason", input: "select", vocabSource: "hold_reasons" },
    { field: "lost_reason", label: "Lost Reason", input: "select", vocabSource: "lost_reasons" },
    { field: "enrolled_status", label: "Enrolled Status", input: "select",
      options: [
        { value: "not_enrolled", label: "Not Enrolled" },
        { value: "enrolled", label: "Enrolled" },
      ] },
    { field: "ready_to_pay_status", label: "Ready to Pay", input: "select",
      options: [
        { value: "not_asked", label: "Not Asked" },
        { value: "yes", label: "Yes" },
        { value: "no", label: "No" },
        { value: "maybe", label: "Maybe" },
      ] },
  ],
};

/* ──────────────────────────────────────────────────────────────────────── */
/* Client → Commercial / Contract                                           */
/* ──────────────────────────────────────────────────────────────────────── */

export const clientCommercialSectionConfig: SectionEditConfig = {
  entity: "client",
  sectionKey: "commercial",
  title: "Commercial & Contract",
  description: "Budget, work needs and contract dates.",
  fields: [
    { field: "budget_min", label: "Budget Min (₹)", input: "number" },
    { field: "budget_max", label: "Budget Max (₹)", input: "number", validate: budgetMaxGteMin },
    { field: "hours_needed", label: "Hours / Day", input: "select", options: HOURS_OPTIONS },
    { field: "work_type", label: "Work Type", input: "select", vocabSource: "work_types" },
    { field: "bhk", label: "BHK", input: "text" },
    { field: "timing", label: "Timing", input: "text" },
    { field: "live_in", label: "Live-In", input: "boolean" },
    { field: "contract_offer_amount", label: "Contract Offer (₹)", input: "number" },
    { field: "max_replacements", label: "Max Replacements", input: "number" },
    { field: "contract_start_date", label: "Contract Start", input: "date" },
    { field: "contract_end_date", label: "Contract End", input: "date", validate: contractEndAfterStart },
    { field: "payment_mode", label: "Payment Mode", input: "text" },
    { field: "payment_details", label: "Payment Details", input: "textarea", span: 2 },
    { field: "special_requirements", label: "Special Requirements", input: "textarea", span: 2 },
  ],
};

/* ──────────────────────────────────────────────────────────────────────── */
/* Client → Maid Preferences                                                */
/* ──────────────────────────────────────────────────────────────────────── */

export const clientPreferencesSectionConfig: SectionEditConfig = {
  entity: "client",
  sectionKey: "preferences",
  title: "Maid Preferences",
  description: "Preferred profile of the maid to be hired.",
  fields: [
    { field: "pref_age_min", label: "Min Age", input: "number" },
    { field: "pref_age_max", label: "Max Age", input: "number", validate: ageMaxGteMin },
    { field: "pref_religion", label: "Religion", input: "select", vocabSource: "religions" },
    { field: "pref_caste", label: "Community / Caste", input: "select", vocabSource: "communities" },
    { field: "pref_experience", label: "Experience Level", input: "select",
      options: [
        { value: "any", label: "Any" },
        { value: "fresher", label: "Fresher" },
        { value: "experienced", label: "Experienced" },
        { value: "senior", label: "Senior" },
      ] },
    { field: "pref_experience_years", label: "Min Exp (years)", input: "number" },
    { field: "pref_locations", label: "Preferred Locations", input: "chips", span: 2, hint: "Press Enter to add" },
    { field: "pref_notes", label: "Preference Notes", input: "textarea", span: 2 },
  ],
};

/* ──────────────────────────────────────────────────────────────────────── */
/* Registry — future sections plug in here                                  */
/* ──────────────────────────────────────────────────────────────────────── */

/* ──────────────────────────────────────────────────────────────────────── */
/* Contract sections                                                        */
/* ──────────────────────────────────────────────────────────────────────── */

export const contractTermsSectionConfig: SectionEditConfig = {
  entity: "contract",
  sectionKey: "terms",
  title: "Contract Terms",
  description: "Duration, dates, trial and template.",
  fields: [
    { field: "template_type", label: "Template", input: "select",
      options: [
        { value: "standard", label: "Standard" },
        { value: "custom", label: "Custom" },
        { value: "trial", label: "Trial" },
      ] },
    { field: "status", label: "Status", input: "select",
      options: [
        { value: "active", label: "Active" },
        { value: "completed", label: "Completed" },
        { value: "cancelled", label: "Cancelled" },
        { value: "replaced", label: "Replaced" },
      ] },
    { field: "contract_duration_months", label: "Duration (months)", input: "number" },
    { field: "custom_duration", label: "Custom Duration", input: "text" },
    { field: "start_date", label: "Start Date", input: "date" },
    { field: "end_date", label: "End Date", input: "date",
      validate: (v, all) => {
        if (!v || !all.start_date) return null;
        return new Date(v) >= new Date(all.start_date) ? null : "End date must be after start date";
      } },
    { field: "trial_days", label: "Trial Days", input: "number" },
    { field: "trial_completed", label: "Trial Completed", input: "boolean" },
    { field: "custom_terms", label: "Custom Terms", input: "textarea", span: 2 },
    { field: "notes", label: "Internal Notes", input: "textarea", span: 2 },
  ],
};

export const contractFinancialSectionConfig: SectionEditConfig = {
  entity: "contract",
  sectionKey: "financial",
  title: "Financial",
  description: "Fees, advance and payment details.",
  fields: [
    { field: "fee_type", label: "Fee Type", input: "select",
      options: [
        { value: "salary_based", label: "Salary Based" },
        { value: "flat", label: "Flat" },
        { value: "custom", label: "Custom" },
      ] },
    { field: "total_fee", label: "Total Fee (₹)", input: "number" },
    { field: "fee_received", label: "Fee Received", input: "boolean" },
    { field: "advance_taken", label: "Advance Taken", input: "boolean" },
    { field: "advance_amount", label: "Advance Amount (₹)", input: "number" },
    { field: "advance_reason", label: "Advance Reason", input: "text", span: 2 },
    { field: "payment_mode", label: "Payment Mode", input: "select",
      options: [
        { value: "cash", label: "Cash" },
        { value: "upi", label: "UPI" },
        { value: "bank", label: "Bank Transfer" },
        { value: "cheque", label: "Cheque" },
      ] },
    { field: "transaction_id", label: "Transaction ID", input: "text" },
  ],
};

export const contractReplacementSectionConfig: SectionEditConfig = {
  entity: "contract",
  sectionKey: "replacement",
  title: "Replacement Policy",
  fields: [
    { field: "replacements_allowed", label: "Replacements Allowed", input: "number" },
    { field: "replacements_used", label: "Replacements Used", input: "number" },
    { field: "cancel_reason", label: "Cancel Reason", input: "textarea", span: 2 },
  ],
};

/* ──────────────────────────────────────────────────────────────────────── */
/* Requirement sections                                                     */
/* ──────────────────────────────────────────────────────────────────────── */

export const requirementBasicsSectionConfig: SectionEditConfig = {
  entity: "requirement",
  sectionKey: "basics",
  title: "Requirement Basics",
  description: "Service, schedule, budget and stage.",
  fields: [
    { field: "service_type", label: "Service", input: "select", vocabSource: "service_categories" },
    { field: "work_type", label: "Work Type", input: "select", vocabSource: "work_types" },
    { field: "hours_needed", label: "Hours / Day", input: "select", options: HOURS_OPTIONS },
    { field: "needs_worker_type", label: "Worker Type", input: "select",
      options: [
        { value: "either", label: "Either" },
        { value: "single", label: "Single" },
        { value: "couple", label: "Couple" },
      ] },
    { field: "budget_min", label: "Budget Min (₹)", input: "number" },
    { field: "budget_max", label: "Budget Max (₹)", input: "number", validate: budgetMaxGteMin },
    { field: "urgency", label: "Urgency", input: "select",
      options: [
        { value: "low", label: "Low" },
        { value: "normal", label: "Normal" },
        { value: "high", label: "High" },
        { value: "immediate", label: "Immediate" },
      ] },
    { field: "need_by_date", label: "Need By", input: "date" },
    { field: "status", label: "Status", input: "select",
      options: [
        { value: "open", label: "Open" },
        { value: "on_hold", label: "On Hold" },
        { value: "fulfilled", label: "Fulfilled" },
        { value: "cancelled", label: "Cancelled" },
      ] },
    { field: "pipeline_stage", label: "Pipeline Stage", input: "select", vocabSource: "pipeline_stages" },
    { field: "lead_heat", label: "Lead Heat", input: "select",
      options: [
        { value: "hot", label: "Hot" },
        { value: "warm", label: "Warm" },
        { value: "cold", label: "Cold" },
      ] },
    { field: "notes", label: "Notes", input: "textarea", span: 2 },
  ],
};

export const requirementHouseholdSectionConfig: SectionEditConfig = {
  entity: "requirement",
  sectionKey: "household",
  title: "Household Context",
  fields: [
    { field: "family_members", label: "Family Members", input: "number" },
    { field: "house_type", label: "House Type", input: "text" },
    { field: "stay_type", label: "Stay Type", input: "text" },
    { field: "baby_age", label: "Baby Age", input: "text" },
    { field: "has_pets", label: "Has Pets", input: "boolean" },
    { field: "pet_count", label: "Pet Count", input: "number" },
  ],
};

/* ──────────────────────────────────────────────────────────────────────── */
/* Registry — future sections plug in here                                  */
/* ──────────────────────────────────────────────────────────────────────── */

export const SECTION_EDIT_CONFIGS: Record<string, SectionEditConfig> = {
  "maid:identity": maidPersonalSectionConfig,
  "maid:work": maidWorkSectionConfig,
  "maid:address": maidAddressSectionConfig,
  "maid:lead": maidLeadSectionConfig,
  "maid:ops": maidOpsSectionConfig,
  // "maid:availability" intentionally removed — replaced by AvailabilityCard + AvailabilityLifecycleDialog (guided single-save flow).
  "client:identity": clientIdentitySectionConfig,
  "client:address": clientAddressSectionConfig,
  "client:lead": clientLeadSectionConfig,
  "client:commercial": clientCommercialSectionConfig,
  "client:preferences": clientPreferencesSectionConfig,
  "contract:terms": contractTermsSectionConfig,
  "contract:financial": contractFinancialSectionConfig,
  "contract:replacement": contractReplacementSectionConfig,
  "requirement:basics": requirementBasicsSectionConfig,
  "requirement:household": requirementHouseholdSectionConfig,
};

export function getSectionConfig(entity: "maid" | "client" | "contract" | "requirement", sectionKey: string): SectionEditConfig | undefined {
  return SECTION_EDIT_CONFIGS[`${entity}:${sectionKey}`];
}



/* ──────────────────────────────────────────────────────────────────────── */
/* Predefined edit reasons                                                  */
/* ──────────────────────────────────────────────────────────────────────── */

export const EDIT_REASON_PRESETS = [
  "Client updated info",
  "Verification correction",
  "Salary negotiation",
  "Operational update",
  "Duplicate cleanup",
  "Other",
];
