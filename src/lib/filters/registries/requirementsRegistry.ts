// Phase FILTER.FINAL.1 — Requirements field registry
// Surfaces operational filters for client_requirements (the hiring slots).
import type { FieldRegistry } from "../types";

export const requirementsRegistry: FieldRegistry = {
  entity: "client_requirements",
  fields: {
    // Work
    service_type:    { key: "service_type", column: "service_type", label: "Service", type: "select", operators: ["eq", "in"], category: "Work", icon: "🧹", displayPriority: 10, quickFilter: true, vocabSource: "service_categories" },
    work_type:       { key: "work_type", column: "work_type", label: "Work Type", type: "select", operators: ["eq", "in"], category: "Work", icon: "⏱️", displayPriority: 20, vocabSource: "work_types" },
    hours_needed:    { key: "hours_needed", column: "hours_needed", label: "Hours", type: "text", operators: ["eq"], category: "Work", icon: "🕐", displayPriority: 30 },
    needs_worker_type: { key: "needs_worker_type", column: "needs_worker_type", label: "Worker Type", type: "select", operators: ["eq"], category: "Work", icon: "👥", displayPriority: 40,
      options: [
        { value: "female", label: "Female" },
        { value: "male", label: "Male" },
        { value: "couple", label: "Couple" },
        { value: "either", label: "Either" },
      ] },

    // Location
    hiring_address_city: { key: "hiring_address_city", column: "hiring_address_city", label: "City", type: "select", operators: ["eq"], category: "Identity", icon: "🏙️", displayPriority: 10, vocabSource: "cities" },
    hiring_address_area: { key: "hiring_address_area", column: "hiring_address_area", label: "Area", type: "text", operators: ["ilike", "eq"], category: "Identity", icon: "📍", displayPriority: 20 },

    // Financial
    budget_min:      { key: "budget_min", column: "budget_min", label: "Min Budget", type: "number", operators: ["gte", "lte"], category: "Financial", icon: "💰", displayPriority: 10, unit: "₹" },
    budget_max:      { key: "budget_max", column: "budget_max", label: "Max Budget", type: "number", operators: ["gte", "lte"], category: "Financial", icon: "💰", displayPriority: 20, unit: "₹" },

    // Status
    status:          { key: "status", column: "status", label: "Status", type: "select", operators: ["eq", "in"], category: "Status", icon: "📌", displayPriority: 10,
      options: [
        { value: "open", label: "Open" },
        { value: "matched", label: "Matched" },
        { value: "on_hold", label: "On Hold" },
        { value: "closed", label: "Closed" },
        { value: "cancelled", label: "Cancelled" },
      ] },
    pipeline_stage:  { key: "pipeline_stage", column: "pipeline_stage", label: "Pipeline Stage", type: "select", operators: ["eq", "in"], category: "Status", icon: "🪜", displayPriority: 20, quickFilter: true, vocabSource: "pipeline_stages" },
    urgency:         { key: "urgency", column: "urgency", label: "Urgency", type: "select", operators: ["eq"], category: "Status", icon: "⚡", displayPriority: 30,
      options: [
        { value: "low", label: "Low" },
        { value: "normal", label: "Normal" },
        { value: "high", label: "High" },
        { value: "urgent", label: "Urgent" },
      ] },
    lead_heat:       { key: "lead_heat", column: "lead_heat", label: "Lead Heat", type: "select", operators: ["eq"], category: "Status", icon: "🔥", displayPriority: 40,
      options: [
        { value: "hot", label: "Hot" },
        { value: "warm", label: "Warm" },
        { value: "cold", label: "Cold" },
      ] },
    has_pets:        { key: "has_pets", column: "has_pets", label: "Has Pets", type: "boolean", operators: ["eq"], category: "Status", icon: "🐾", displayPriority: 50 },

    // Operational
    need_by_date:    { key: "need_by_date", column: "need_by_date", label: "Need By", type: "date", operators: ["gte", "lte", "between"], category: "Operational", icon: "📆", displayPriority: 10 },
    created_at:      { key: "created_at", column: "created_at", label: "Created", type: "date", operators: ["gte", "lte", "between"], category: "Operational", icon: "📆", displayPriority: 20 },
    updated_at:      { key: "updated_at", column: "updated_at", label: "Last Activity", type: "date", operators: ["gte", "lte", "between"], category: "Operational", icon: "⏰", displayPriority: 30 },

    // Joins (hidden — internal id pivots)
    client_id:       { key: "client_id", column: "client_id", label: "Client", type: "uuid", operators: ["eq", "in"], hiddenFromExplorer: true },
    assigned_maid_id:{ key: "assigned_maid_id", column: "assigned_maid_id", label: "Assigned Maid", type: "uuid", operators: ["eq"], hiddenFromExplorer: true },
  },
  searchColumns: ["location", "hiring_address_area", "notes"],
  defaultSort: { column: "created_at", ascending: false },
};
