// Phase C.2.2 — Clients field registry (Phase C.3.2: annotated for discovery)
import type { FieldRegistry } from "../types";

export const clientsRegistry: FieldRegistry = {
  entity: "clients",
  fields: {
    // Identity
    client_name:     { key: "client_name", column: "client_name", label: "Name", type: "text", operators: ["ilike"], category: "Identity", icon: "👤", displayPriority: 10 },
    phone:           { key: "phone", column: "phone", label: "Phone", type: "text", operators: ["ilike", "eq"], category: "Identity", icon: "📞", displayPriority: 20 },
    location:        { key: "location", column: "location", label: "Location", type: "text", operators: ["ilike"], category: "Identity", icon: "📍", displayPriority: 30 },

    // Work
    work_type:       { key: "work_type", column: "work_type", label: "Work Type", type: "select", operators: ["eq", "in"], category: "Work", icon: "⏱️", displayPriority: 10,
      options: [
        { value: "full_time", label: "Full Time" },
        { value: "part_time", label: "Part Time" },
        { value: "live_in", label: "Live In" },
      ] },
    services_needed: { key: "services_needed", column: "services_needed", label: "Services", type: "array-contains", operators: ["contains", "overlaps"], category: "Work", icon: "🧹", displayPriority: 20, quickFilter: true },
    primary_service: { key: "primary_service", column: "primary_service", label: "Primary Service", type: "select", operators: ["eq"], category: "Work", icon: "⭐", displayPriority: 30 },

    // Financial
    budget_min:      { key: "budget_min", column: "budget_min", label: "Min Budget", type: "number", operators: ["gte", "lte"], category: "Financial", icon: "💰", displayPriority: 10 },
    budget_max:      { key: "budget_max", column: "budget_max", label: "Max Budget", type: "number", operators: ["gte", "lte"], category: "Financial", icon: "💰", displayPriority: 20 },

    // Status
    status:          { key: "status", column: "status", label: "Status", type: "select", operators: ["eq", "in"], category: "Status", icon: "📌", displayPriority: 10, quickFilter: true },
    pipeline_stage:  { key: "pipeline_stage", column: "pipeline_stage", label: "Pipeline Stage", type: "select", operators: ["eq", "in"], category: "Status", icon: "🪜", displayPriority: 20, quickFilter: true },
    lead_type:       { key: "lead_type", column: "lead_type", label: "Lead Type", type: "select", operators: ["eq"], category: "Status", icon: "🎯", displayPriority: 30,
      options: [
        { value: "hot", label: "Hot" },
        { value: "warm", label: "Warm" },
        { value: "cold", label: "Cold" },
        { value: "unknown", label: "Unknown" },
      ] },
    enrolled_status: { key: "enrolled_status", column: "enrolled_status", label: "Enrolled", type: "select", operators: ["eq"], category: "Status", icon: "✅", displayPriority: 40,
      options: [
        { value: "enrolled", label: "Enrolled" },
        { value: "not_enrolled", label: "Not Enrolled" },
      ] },
    is_blacklisted:  { key: "is_blacklisted", column: "is_blacklisted", label: "Blacklisted", type: "boolean", operators: ["eq"], category: "Status", icon: "🚫", displayPriority: 50 },

    // Operational
    created_at:      { key: "created_at", column: "created_at", label: "Created", type: "date", operators: ["gte", "lte", "between"], category: "Operational", icon: "📆", displayPriority: 10 },

    // Synthetic
    budget_overlap:  { key: "budget_overlap", column: "_budget_overlap", label: "Budget Range", type: "number", clientOnly: true, hiddenFromExplorer: true },
  },
  searchColumns: ["client_name", "phone", "location"],
  defaultSort: { column: "created_at", ascending: false },
  baseFilter: (qb) => qb.is("deleted_at", null),
};
