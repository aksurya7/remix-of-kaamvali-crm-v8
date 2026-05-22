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
/* Registry — future sections plug in here                                  */
/* ──────────────────────────────────────────────────────────────────────── */

export const SECTION_EDIT_CONFIGS: Record<string, SectionEditConfig> = {
  "maid:identity": maidPersonalSectionConfig,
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
