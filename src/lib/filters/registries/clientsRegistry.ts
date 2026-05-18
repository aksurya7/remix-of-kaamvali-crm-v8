// Phase C.2.2 / FILTER.FINAL.1 — Clients field registry
import type { FieldRegistry } from "../types";

export const clientsRegistry: FieldRegistry = {
  entity: "clients",
  fields: {
    // Identity
    client_name:     { key: "client_name", column: "client_name", label: "Name", type: "text", operators: ["ilike"], category: "Identity", icon: "👤", displayPriority: 10 },
    phone:           { key: "phone", column: "phone", label: "Phone", type: "text", operators: ["ilike", "eq"], category: "Identity", icon: "📞", displayPriority: 20 },

    // Location — structured (replaces free-text `location`)
    address_city:    { key: "address_city", column: "address_city", label: "City", type: "select", operators: ["eq"], category: "Identity", icon: "🏙️", displayPriority: 30, vocabSource: "cities" },
    address_area:    { key: "address_area", column: "address_area", label: "Area", type: "text", operators: ["ilike", "eq"], category: "Identity", icon: "📍", displayPriority: 35 },

    // Personal
    marital_status:  { key: "marital_status", column: "marital_status", label: "Marital Status", type: "select", operators: ["eq"], category: "Personal", icon: "💍", displayPriority: 10, vocabSource: "marital_status" },

    // Work
    work_type:       { key: "work_type", column: "work_type", label: "Work Type", type: "select", operators: ["eq", "in"], category: "Work", icon: "⏱️", displayPriority: 10, vocabSource: "work_types" },
    services_needed: { key: "services_needed", column: "services_needed", label: "Services", type: "array-contains", operators: ["contains", "overlaps"], category: "Work", icon: "🧹", displayPriority: 20, quickFilter: true, vocabSource: "service_categories" },
    primary_service: { key: "primary_service", column: "primary_service", label: "Primary Service", type: "select", operators: ["eq"], category: "Work", icon: "⭐", displayPriority: 30, vocabSource: "service_categories" },

    // Preferences
    pref_religion:   { key: "pref_religion", column: "pref_religion", label: "Preferred Religion", type: "select", operators: ["eq"], category: "Personal", icon: "🕊️", displayPriority: 20, vocabSource: "religions" },
    pref_age_min:    { key: "pref_age_min", column: "pref_age_min", label: "Preferred Age Min", type: "number", operators: ["gte", "lte"], category: "Personal", icon: "🎂", displayPriority: 30 },
    pref_age_max:    { key: "pref_age_max", column: "pref_age_max", label: "Preferred Age Max", type: "number", operators: ["gte", "lte"], category: "Personal", icon: "🎂", displayPriority: 31 },

    // Financial
    budget_min:      { key: "budget_min", column: "budget_min", label: "Min Budget", type: "number", operators: ["gte", "lte"], category: "Financial", icon: "💰", displayPriority: 10, unit: "₹" },
    budget_max:      { key: "budget_max", column: "budget_max", label: "Max Budget", type: "number", operators: ["gte", "lte"], category: "Financial", icon: "💰", displayPriority: 20, unit: "₹" },
    ready_to_pay:    { key: "ready_to_pay", column: "ready_to_pay", label: "Ready to Pay", type: "boolean", operators: ["eq"], category: "Financial", icon: "💳", displayPriority: 30 },

    // Status
    status:          { key: "status", column: "status", label: "Status", type: "select", operators: ["eq", "in"], category: "Status", icon: "📌", displayPriority: 10, quickFilter: true },
    pipeline_stage:  { key: "pipeline_stage", column: "pipeline_stage", label: "Pipeline Stage", type: "select", operators: ["eq", "in"], category: "Status", icon: "🪜", displayPriority: 20, quickFilter: true, vocabSource: "pipeline_stages" },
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

    // Acquisition / Ops
    lead_source:     { key: "lead_source", column: "lead_source", label: "Lead Source", type: "select", operators: ["eq", "in"], category: "Operational", icon: "🎯", displayPriority: 5, vocabSource: "lead_sources_client" },
    assigned_to:     { key: "assigned_to", column: "assigned_to", label: "Assigned To", type: "text", operators: ["ilike", "eq"], category: "Operational", icon: "🧑‍💼", displayPriority: 15 },

    // Operational
    created_at:      { key: "created_at", column: "created_at", label: "Created", type: "date", operators: ["gte", "lte", "between"], category: "Operational", icon: "📆", displayPriority: 10 },
    last_activity_at:{ key: "last_activity_at", column: "last_activity_at", label: "Last Activity", type: "date", operators: ["gte", "lte", "between"], category: "Operational", icon: "⏰", displayPriority: 12 },

    // Deprecated free-text — hidden from Explorer picker
    location:        { key: "location", column: "location", label: "Location (legacy)", type: "text", operators: ["ilike"], hiddenFromExplorer: true },

    // Synthetic
    budget_overlap:  { key: "budget_overlap", column: "_budget_overlap", label: "Budget Range", type: "number", clientOnly: true, hiddenFromExplorer: true },
  },
  searchColumns: ["client_name", "phone", "location", "address_area"],
  defaultSort: { column: "created_at", ascending: false },
  baseFilter: (qb) => qb.is("deleted_at", null),
};
