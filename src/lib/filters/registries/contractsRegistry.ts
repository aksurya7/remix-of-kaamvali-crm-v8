// Phase C.2.3 — Contracts field registry
// Canonical filter source of truth for the contracts list.
// Note: `contracts` has no `deleted_at` column → no baseFilter.
// Relational fields (client name, maid name) are pulled via PostgREST embedded selects
// in the page's selectClause, not as registry fields.
import type { FieldRegistry } from "../types";

export const contractsRegistry: FieldRegistry = {
  entity: "contracts",
  fields: {
    status:                    { key: "status",                    column: "status",                    label: "Status",            type: "select",  operators: ["eq", "in"] },
    fee_type:                  { key: "fee_type",                  column: "fee_type",                  label: "Fee Type",          type: "select",  operators: ["eq"] },
    payment_mode:              { key: "payment_mode",              column: "payment_mode",              label: "Payment Mode",      type: "select",  operators: ["eq"] },
    template_type:             { key: "template_type",             column: "template_type",             label: "Template",          type: "select",  operators: ["eq"] },
    fee_received:              { key: "fee_received",              column: "fee_received",              label: "Fee Received",      type: "boolean", operators: ["eq"] },
    advance_taken:             { key: "advance_taken",             column: "advance_taken",             label: "Advance Taken",     type: "boolean", operators: ["eq"] },
    trial_completed:           { key: "trial_completed",           column: "trial_completed",           label: "Trial Completed",   type: "boolean", operators: ["eq"] },
    contract_duration_months:  { key: "contract_duration_months",  column: "contract_duration_months",  label: "Duration (months)", type: "number",  operators: ["gte", "lte", "between"] },
    total_fee:                 { key: "total_fee",                 column: "total_fee",                 label: "Total Fee",         type: "number",  operators: ["gte", "lte", "between"] },
    replacements_used:         { key: "replacements_used",         column: "replacements_used",         label: "Replacements Used", type: "number",  operators: ["gte", "lte"] },
    start_date:                { key: "start_date",                column: "start_date",                label: "Start Date",        type: "date",    operators: ["gte", "lte", "between"] },
    end_date:                  { key: "end_date",                  column: "end_date",                  label: "End Date",          type: "date",    operators: ["gte", "lte", "between"] },
    created_at:                { key: "created_at",                column: "created_at",                label: "Created",           type: "date",    operators: ["gte", "lte", "between"] },
    client_id:                 { key: "client_id",                 column: "client_id",                 label: "Client",            type: "uuid",    operators: ["eq", "in"] },
    maid_id:                   { key: "maid_id",                   column: "maid_id",                   label: "Maid",              type: "uuid",    operators: ["eq", "in"] },

    // Client-only synthetic filters
    // Expiry bucket: computed from end_date + status (7days / 30days / this_month / next_month / expired / renewal_pending)
    expiry_bucket:             { key: "expiry_bucket",             column: "_expiry_bucket",            label: "Expiry",            type: "select",  clientOnly: true },
    // Name search: matches embedded client.client_name or maid.name on the current page
    name_search:               { key: "name_search",               column: "_name_search",              label: "Name",              type: "text",    clientOnly: true },
    // Replacement status synthetic: "none" | "partial" | "exhausted"
    replacement_status:        { key: "replacement_status",        column: "_replacement_status",       label: "Replacements",      type: "select",  clientOnly: true },
  },
  searchColumns: [],          // Name search is client-only (joins required for server-side text search)
  defaultSort: { column: "created_at", ascending: false },
};
