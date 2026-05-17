// Phase C.2.2 — Clients field registry
// Mirrors maidsRegistry pattern. Single source of truth for clients list filtering.
import type { FieldRegistry } from "../types";

export const clientsRegistry: FieldRegistry = {
  entity: "clients",
  fields: {
    client_name:     { key: "client_name", column: "client_name", label: "Name", type: "text", operators: ["ilike"] },
    phone:           { key: "phone", column: "phone", label: "Phone", type: "text", operators: ["ilike", "eq"] },
    location:        { key: "location", column: "location", label: "Location", type: "text", operators: ["ilike"] },
    status:          { key: "status", column: "status", label: "Status", type: "select", operators: ["eq", "in"] },
    pipeline_stage:  { key: "pipeline_stage", column: "pipeline_stage", label: "Pipeline Stage", type: "select", operators: ["eq", "in"] },
    lead_type:       { key: "lead_type", column: "lead_type", label: "Lead Type", type: "select", operators: ["eq"] },
    work_type:       { key: "work_type", column: "work_type", label: "Work Type", type: "multi-select", operators: ["in", "eq"] },
    services_needed: { key: "services_needed", column: "services_needed", label: "Services", type: "array-contains", operators: ["contains", "overlaps"] },
    is_blacklisted:  { key: "is_blacklisted", column: "is_blacklisted", label: "Blacklisted", type: "boolean", operators: ["eq"] },
    enrolled_status: { key: "enrolled_status", column: "enrolled_status", label: "Enrolled", type: "select", operators: ["eq"] },
    primary_service: { key: "primary_service", column: "primary_service", label: "Primary Service", type: "select", operators: ["eq"] },
    budget_min:      { key: "budget_min", column: "budget_min", label: "Min Budget", type: "number", operators: ["gte", "lte"] },
    budget_max:      { key: "budget_max", column: "budget_max", label: "Max Budget", type: "number", operators: ["gte", "lte"] },
    created_at:      { key: "created_at", column: "created_at", label: "Created", type: "date", operators: ["gte", "lte", "between"] },

    // Client-only synthetic field: overlap match on budget range (server cannot do single-op overlap)
    budget_overlap:  { key: "budget_overlap", column: "_budget_overlap", label: "Budget Range", type: "number", clientOnly: true },
  },
  searchColumns: ["client_name", "phone", "location"],
  defaultSort: { column: "created_at", ascending: false },
  baseFilter: (qb) => qb.is("deleted_at", null),
};
