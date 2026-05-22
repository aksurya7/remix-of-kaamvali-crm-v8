// PHASE EDIT.1 — Section editor field configs (pilot)
// Drives FieldEditor inputs + validation. Reuses filter registry where
// possible (vocabSource, type) so future migrations stay DRY.

import { maidsRegistry } from "@/lib/filters/registries/maidsRegistry";
import type { Validator } from "./editEngine";

export type EditorInputType =
  | "text"
  | "number"
  | "select"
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
  entity: "maid" | "client";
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
      field: "aadhaar_number",
      label: "Aadhaar No.",
      input: "text",
      validate: (v) => {
        if (!v) return null;
        const digits = String(v).replace(/\D/g, "");
        if (digits.length !== 12) return "Aadhaar must be 12 digits";
        return null;
      },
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
    { field: "work_type", label: "Work Type", input: "select", vocabSource: "work_types" },
    { field: "work_hours", label: "Hours / Day", input: "text" },
    { field: "experience_years", label: "Experience (years)", input: "number",
      validate: (v) => {
        if (v == null || v === "") return null;
        const n = Number(v);
        if (Number.isNaN(n) || n < 0 || n > 60) return "Experience must be 0–60";
        return null;
      },
    },
    { field: "salary_min", label: "Salary Min (₹)", input: "number" },
    { field: "salary_max", label: "Salary Max (₹)", input: "number" },
    { field: "salary_negotiable", label: "Salary Negotiable", input: "boolean" },
    { field: "current_salary", label: "Current Salary (₹)", input: "number" },
    { field: "available_now", label: "Available Now", input: "boolean" },
    { field: "available_from", label: "Available From", input: "date" },
    { field: "joining_urgency", label: "Joining Urgency", input: "text" },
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
    { field: "address_pincode", label: "Pincode", input: "text" },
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
    { field: "alt_phone", label: "Alternate Phone", input: "text" },
    { field: "email", label: "Email", input: "text", span: 2 },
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
};

export function getSectionConfig(entity: "maid" | "client", sectionKey: string): SectionEditConfig | undefined {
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
