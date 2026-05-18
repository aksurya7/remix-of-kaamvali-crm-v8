// Phase C.2.3 — Contracts field registry (Phase C.3.2: annotated for discovery)
import type { FieldRegistry } from "../types";

export const contractsRegistry: FieldRegistry = {
  entity: "contracts",
  fields: {
    // Status
    status:                    { key: "status", column: "status", label: "Status", type: "select", operators: ["eq", "in"], category: "Status", icon: "📌", displayPriority: 10, quickFilter: true,
      options: [
        { value: "active", label: "Active" },
        { value: "completed", label: "Completed" },
        { value: "cancelled", label: "Cancelled" },
        { value: "expired", label: "Expired" },
      ] },
    trial_completed:           { key: "trial_completed", column: "trial_completed", label: "Trial Completed", type: "boolean", operators: ["eq"], category: "Status", icon: "🧪", displayPriority: 20 },

    // Contract
    template_type:             { key: "template_type", column: "template_type", label: "Template", type: "select", operators: ["eq"], category: "Contract", icon: "📄", displayPriority: 10 },
    contract_duration_months:  { key: "contract_duration_months", column: "contract_duration_months", label: "Duration (months)", type: "number", operators: ["gte", "lte", "between"], category: "Contract", icon: "📐", displayPriority: 20 },
    start_date:                { key: "start_date", column: "start_date", label: "Start Date", type: "date", operators: ["gte", "lte", "between"], category: "Contract", icon: "🚀", displayPriority: 30 },
    end_date:                  { key: "end_date", column: "end_date", label: "End Date", type: "date", operators: ["gte", "lte", "between"], category: "Contract", icon: "🏁", displayPriority: 40 },

    // Financial
    fee_type:                  { key: "fee_type", column: "fee_type", label: "Fee Type", type: "select", operators: ["eq"], category: "Financial", icon: "💵", displayPriority: 10,
      options: [
        { value: "salary_based", label: "Salary Based" },
        { value: "fixed", label: "Fixed" },
      ] },
    payment_mode:              { key: "payment_mode", column: "payment_mode", label: "Payment Mode", type: "select", operators: ["eq"], category: "Financial", icon: "💳", displayPriority: 20 },
    fee_received:              { key: "fee_received", column: "fee_received", label: "Fee Received", type: "boolean", operators: ["eq"], category: "Financial", icon: "✅", displayPriority: 30 },
    advance_taken:             { key: "advance_taken", column: "advance_taken", label: "Advance Taken", type: "boolean", operators: ["eq"], category: "Financial", icon: "💸", displayPriority: 40 },
    total_fee:                 { key: "total_fee", column: "total_fee", label: "Total Fee", type: "number", operators: ["gte", "lte", "between"], category: "Financial", icon: "💰", displayPriority: 50, unit: "₹" },

    // Lifecycle reason (uses unified reason catalog)
    cancel_reason:             { key: "cancel_reason", column: "cancel_reason", label: "Cancel Reason", type: "select", operators: ["eq", "in"], category: "Status", icon: "💬", displayPriority: 30, vocabSource: "reason_catalog" },


    // Operational
    replacements_used:         { key: "replacements_used", column: "replacements_used", label: "Replacements Used", type: "number", operators: ["gte", "lte"], category: "Operational", icon: "🔁", displayPriority: 10 },
    created_at:                { key: "created_at", column: "created_at", label: "Created", type: "date", operators: ["gte", "lte", "between"], category: "Operational", icon: "📆", displayPriority: 20 },

    // Joins (hidden from cross-entity Filters — they're internal id pivots)
    client_id:                 { key: "client_id", column: "client_id", label: "Client", type: "uuid", operators: ["eq", "in"], hiddenFromExplorer: true },
    maid_id:                   { key: "maid_id", column: "maid_id", label: "Maid", type: "uuid", operators: ["eq", "in"], hiddenFromExplorer: true },

    // Synthetic client-only — surfaced as quick filters on the Contracts page
    expiry_bucket:             { key: "expiry_bucket", column: "_expiry_bucket", label: "Expiry", type: "select", clientOnly: true, hiddenFromExplorer: true },
    name_search:               { key: "name_search", column: "_name_search", label: "Name", type: "text", clientOnly: true, hiddenFromExplorer: true },
    replacement_status:        { key: "replacement_status", column: "_replacement_status", label: "Replacements", type: "select", clientOnly: true, hiddenFromExplorer: true },
  },
  searchColumns: [],
  defaultSort: { column: "created_at", ascending: false },
};
