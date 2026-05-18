// Phase C.1 — Filter engine core types
// Shared by FieldRegistry, QueryBuilder, useEntityList.

export type FieldType =
  | "text"
  | "number"
  | "boolean"
  | "select"
  | "multi-select"
  | "array-contains"   // text[] columns (e.g. services)
  | "date"
  | "uuid";

export type FilterOperator =
  | "eq"
  | "neq"
  | "ilike"            // case-insensitive substring (text)
  | "starts"           // ilike 'val%'
  | "in"               // value: string[]
  | "contains"         // array column contains ALL values
  | "overlaps"         // array column overlaps any value
  | "gte"
  | "lte"
  | "between"          // value: { min, max }
  | "is_null"
  | "not_null";

/** Single applied filter — what useEntityList consumes. */
export interface AppliedFilter {
  field: string;            // FieldDef.key
  op: FilterOperator;
  value?: any;
}

/** Field definition in a registry. */
export interface FieldDef {
  key: string;              // logical key (matches AppliedFilter.field)
  column: string;           // db column name
  label: string;
  type: FieldType;
  /** Operators allowed for this field in UI builders. */
  operators?: FilterOperator[];
  /** If set, this field is computed client-side, not pushed to server. */
  clientOnly?: boolean;

  // ── Discovery metadata (Phase C.3.2 — registry-driven Filters) ───────────
  /** If false, the field is NOT exposed in registry-driven UIs (Filters picker, etc.). Default: true. */
  filterable?: boolean;
  /** Category label for grouping in the Add-Filter picker (e.g. "Personal", "Work"). */
  category?: string;
  /** Emoji or short string shown next to the field in pickers/chips. */
  icon?: string;
  /** Lower = higher priority within a category. */
  displayPriority?: number;
  /** Flag a field as a quick filter (rendered as a pill row instead of buried in the picker). */
  quickFilter?: boolean;
  /** Hide from the cross-entity Filters/Explorer page (e.g. internal uuid joins). */
  hiddenFromExplorer?: boolean;
  /** For select-like fields: fixed option list (when the registry can express it). */
  options?: { value: string; label: string }[];
  /** Phase FILTER.FINAL.1 — if set, options are loaded from a DB vocabulary at render time. */
  vocabSource?:
    | "religions" | "communities" | "genders" | "pipeline_stages"
    | "lead_sources" | "lead_sources_maid" | "lead_sources_client"
    | "service_categories" | "cuisines" | "reason_catalog"
    | "hold_reasons" | "lost_reasons" | "marital_status" | "work_types" | "cities";
  /** Friendly unit/suffix shown in chips (e.g. "yrs", "₹"). */
  unit?: string;
}

export interface FieldRegistry {
  entity: string;           // table name
  fields: Record<string, FieldDef>;
  /** Columns scanned by the global text search input. */
  searchColumns: string[];
  /** Default sort applied when none specified. */
  defaultSort?: { column: string; ascending: boolean };
  /** Always-on server filter (e.g. soft-delete exclusion). */
  baseFilter?: (qb: any) => any;
}

export interface SortSpec {
  column: string;
  ascending: boolean;
}

export interface ListQueryParams {
  filters?: AppliedFilter[];
  search?: string;
  sort?: SortSpec;
  page?: number;            // 0-indexed
  pageSize?: number;
}
