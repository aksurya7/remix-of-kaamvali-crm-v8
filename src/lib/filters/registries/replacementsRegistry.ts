// Phase C.2.4 — Replacements field registry
// Canonical filter source of truth for the replacement_requests list.
// Note: `replacement_requests` has no `deleted_at` column → no baseFilter.
// Note: `replacement_requests` has no FK constraints in the schema, so relational
// fields (client/maid names) cannot be embedded via PostgREST. They are resolved
// from auxiliary lookup maps on the page (clients/maids fetched once for dialogs
// & rendering) and exposed here as `clientOnly` synthetic filters.
import type { FieldRegistry } from "../types";

export const replacementsRegistry: FieldRegistry = {
  entity: "replacement_requests",
  fields: {
    status:           { key: "status",           column: "status",           label: "Status",        type: "select",  operators: ["eq", "in"], category: "Status", icon: "📌", displayPriority: 10,
      options: [
        { value: "pending", label: "Pending" },
        { value: "in_progress", label: "In Progress" },
        { value: "completed", label: "Completed" },
        { value: "cancelled", label: "Cancelled" },
      ] },
    priority:         { key: "priority",         column: "priority",         label: "Priority",      type: "select",  operators: ["eq"], category: "Status", icon: "⚡", displayPriority: 20,
      options: [
        { value: "low", label: "Low" },
        { value: "normal", label: "Normal" },
        { value: "high", label: "High" },
        { value: "urgent", label: "Urgent" },
      ] },
    reason:           { key: "reason",           column: "reason",           label: "Reason",        type: "select",  operators: ["eq", "in"], category: "Status", icon: "💬", displayPriority: 30, vocabSource: "reason_catalog" },

    client_id:        { key: "client_id",        column: "client_id",        label: "Client",        type: "uuid",    operators: ["eq", "in"] },
    contract_id:      { key: "contract_id",      column: "contract_id",      label: "Contract",      type: "uuid",    operators: ["eq"] },
    requirement_id:   { key: "requirement_id",   column: "requirement_id",   label: "Requirement",   type: "uuid",    operators: ["eq"] },
    current_maid_id:  { key: "current_maid_id",  column: "current_maid_id",  label: "Current Maid",  type: "uuid",    operators: ["eq"] },
    new_maid_id:      { key: "new_maid_id",      column: "new_maid_id",      label: "New Maid",      type: "uuid",    operators: ["eq"] },
    created_at:       { key: "created_at",       column: "created_at",       label: "Requested",     type: "date",    operators: ["gte", "lte", "between"] },
    updated_at:       { key: "updated_at",       column: "updated_at",       label: "Last Activity", type: "date",    operators: ["gte", "lte", "between"] },

    // Client-only synthetic filters (computed via auxiliary maps on page).
    // Buckets the request lifecycle into open / in_progress / done / cancelled.
    state_bucket:     { key: "state_bucket",     column: "_state_bucket",    label: "Stage",         type: "select",  clientOnly: true },
    // Free-text search across client name / client_id / phone / current maid name / new maid name / reason.
    name_search:      { key: "name_search",      column: "_name_search",     label: "Name",          type: "text",    clientOnly: true },
  },
  searchColumns: [], // text search joins client/maid names → handled client-side via name_search
  defaultSort: { column: "created_at", ascending: false },
};
