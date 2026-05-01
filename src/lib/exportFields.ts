// Catalog of fields available in CSV/Excel exports per entity.
// Field keys must match the column labels produced by `shapeMaid` / `shapeClient`
// / `shapeRequirement` in src/pages/ImportExport.tsx.

export type ExportEntityKey = "maids" | "clients" | "requirements";

export const EXPORT_FIELDS: Record<ExportEntityKey, string[]> = {
  maids: [
    "Name",
    "Phone",
    "Location",
    "Services",
    "Experience",
    "Salary",
    "Work Type",
    "Availability",
    "Languages",
    "Skills",
    "Status",
    "Photo URL",
    "Documents",
    "Created At",
    // Couple-only columns (kept here so admin can hide them too)
    "Worker Type",
    "Primary Name",
    "Partner Name",
    "Partner Phone",
    "Primary Experience",
    "Partner Experience",
    "Primary Skills",
    "Partner Skills",
  ],
  clients: [
    "Name",
    "Phone",
    "Location",
    "Lead Source",
    "Status",
    "Pipeline Stage",
    "Payment Screenshot URL",
    "Contract Document URL",
    "Created At",
  ],
  requirements: [
    "Service Needed",
    "Budget Min",
    "Budget Max",
    "Work Type",
    "Hours Needed",
    "Urgency",
    "Requirement Status",
    "Pipeline Stage",
    "Requirement Created At",
  ],
};

export type ExportFieldConfig = Partial<Record<ExportEntityKey, Record<string, boolean>>>;

/** Build a default config with every field enabled. */
export function defaultExportFieldConfig(): ExportFieldConfig {
  const out: ExportFieldConfig = {};
  for (const ent of Object.keys(EXPORT_FIELDS) as ExportEntityKey[]) {
    out[ent] = Object.fromEntries(EXPORT_FIELDS[ent].map((f) => [f, true]));
  }
  return out;
}

/** Returns true when the field should be included for the given entity.
 * Unknown/unconfigured fields default to TRUE (so new columns appear by default). */
export function isFieldEnabled(
  config: ExportFieldConfig | null | undefined,
  entity: ExportEntityKey,
  field: string,
): boolean {
  const ent = config?.[entity];
  if (!ent) return true;
  if (!(field in ent)) return true;
  return ent[field] !== false;
}

/** Filter a shaped row to keep only enabled keys for the given entity. */
export function filterRowByConfig(
  row: Record<string, any>,
  config: ExportFieldConfig | null | undefined,
  entity: ExportEntityKey,
): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(row)) {
    if (isFieldEnabled(config, entity, k)) out[k] = v;
  }
  return out;
}
