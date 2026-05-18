// Phase C.1 / FILTER.FINAL.1 — Maids field registry
// Operationally complete: structured city/area replace free-text work_area,
// religion/community/marital/gender/work_type/lead_source pull from DB vocab.
import type { FieldRegistry } from "../types";

export const maidsRegistry: FieldRegistry = {
  entity: "maids",
  fields: {
    // Identity
    name:               { key: "name", column: "name", label: "Name", type: "text", operators: ["ilike"], category: "Identity", icon: "👤", displayPriority: 10 },
    phone:              { key: "phone", column: "phone", label: "Phone", type: "text", operators: ["ilike", "eq"], category: "Identity", icon: "📞", displayPriority: 20 },

    // Personal — DB vocab driven
    gender:             { key: "gender", column: "gender", label: "Gender", type: "select", operators: ["eq"], category: "Personal", icon: "⚧", displayPriority: 10, vocabSource: "genders" },
    age:                { key: "age", column: "age", label: "Age", type: "number", operators: ["gte", "lte", "between"], category: "Personal", icon: "🎂", displayPriority: 20, unit: "" },
    religion:           { key: "religion", column: "religion", label: "Religion", type: "select", operators: ["eq"], category: "Personal", icon: "🕊️", displayPriority: 30, vocabSource: "religions" },
    community:          { key: "community", column: "community", label: "Community", type: "select", operators: ["eq"], category: "Personal", icon: "🏘️", displayPriority: 35, vocabSource: "communities" },
    marital_status:     { key: "marital_status", column: "marital_status", label: "Marital Status", type: "select", operators: ["eq"], category: "Personal", icon: "💍", displayPriority: 40, vocabSource: "marital_status" },
    languages:          { key: "languages", column: "languages", label: "Languages", type: "array-contains", operators: ["overlaps", "contains"], category: "Personal", icon: "🗣️", displayPriority: 50 },

    // Location — structured
    address_city:       { key: "address_city", column: "address_city", label: "City", type: "select", operators: ["eq"], category: "Work", icon: "🏙️", displayPriority: 5, vocabSource: "cities" },
    address_area:       { key: "address_area", column: "address_area", label: "Area", type: "text", operators: ["ilike", "eq"], category: "Work", icon: "📍", displayPriority: 8 },

    // Work
    work_type:          { key: "work_type", column: "work_type", label: "Work Type", type: "select", operators: ["eq", "in"], category: "Work", icon: "⏱️", displayPriority: 20, vocabSource: "work_types" },
    work_hours:         { key: "work_hours", column: "work_hours", label: "Hours", type: "text", operators: ["eq", "in"], category: "Work", icon: "🕐", displayPriority: 30 },
    worker_type:        { key: "worker_type", column: "worker_type", label: "Worker Type", type: "select", operators: ["eq"], category: "Work", icon: "👥", displayPriority: 40,
      options: [
        { value: "single_female", label: "Single Female" },
        { value: "single_male", label: "Single Male" },
        { value: "couple", label: "Couple" },
      ] },
    services:           { key: "services", column: "services", label: "Services", type: "array-contains", operators: ["contains", "overlaps"], category: "Work", icon: "🧹", displayPriority: 50, quickFilter: true, vocabSource: "service_categories" },
    primary_service:    { key: "primary_service", column: "primary_service", label: "Primary Service", type: "select", operators: ["eq"], category: "Work", icon: "⭐", displayPriority: 60, vocabSource: "service_categories" },
    experience_years:   { key: "experience_years", column: "experience_years", label: "Experience", type: "number", operators: ["gte", "lte", "between"], category: "Work", icon: "📅", displayPriority: 70, unit: "" },

    // Availability
    available_now:      { key: "available_now", column: "available_now", label: "Available Now", type: "boolean", operators: ["eq"], category: "Availability", icon: "✅", displayPriority: 10 },
    available_from:     { key: "available_from", column: "available_from", label: "Available From", type: "date", operators: ["gte", "lte", "between"], category: "Availability", icon: "📆", displayPriority: 20 },

    // Financial
    salary_expectation: { key: "salary_expectation", column: "salary_expectation", label: "Salary", type: "number", operators: ["gte", "lte", "between"], category: "Financial", icon: "💰", displayPriority: 10, unit: "₹" },

    // Status
    status:             { key: "status", column: "status", label: "Status", type: "select", operators: ["eq", "in"], category: "Status", icon: "📌", displayPriority: 10, quickFilter: true,
      options: [
        { value: "active", label: "Active" },
        { value: "inactive", label: "Inactive" },
        { value: "hired", label: "Hired" },
        { value: "blacklisted", label: "Blacklisted" },
      ] },
    is_blacklisted:     { key: "is_blacklisted", column: "is_blacklisted", label: "Blacklisted", type: "boolean", operators: ["eq"], category: "Status", icon: "🚫", displayPriority: 20 },
    pet_friendly:       { key: "pet_friendly", column: "pet_friendly", label: "Pet Friendly", type: "boolean", operators: ["eq"], category: "Status", icon: "🐾", displayPriority: 30 },

    // Acquisition
    lead_source:        { key: "lead_source", column: "lead_source", label: "Lead Source", type: "select", operators: ["eq", "in"], category: "Operational", icon: "🎯", displayPriority: 5, vocabSource: "lead_sources_maid" },
    times_hired:        { key: "times_hired", column: "times_hired", label: "Times Hired", type: "number", operators: ["gte", "lte"], category: "Operational", icon: "🏆", displayPriority: 20 },

    // Operational
    created_at:         { key: "created_at", column: "created_at", label: "Created", type: "date", operators: ["gte", "lte", "between"], category: "Operational", icon: "📆", displayPriority: 10 },

    // Deprecated free-text fields — hidden from Explorer picker (structured city/area replaces them)
    work_area:          { key: "work_area", column: "work_area", label: "Work Area (legacy)", type: "text", operators: ["ilike"], hiddenFromExplorer: true },

    // Synthetic client-only — hidden from cross-entity Filters
    couple_skill:       { key: "couple_skill", column: "_couple_skill", label: "Couple Skill", type: "text", clientOnly: true, hiddenFromExplorer: true },
    couple_live_in:     { key: "couple_live_in", column: "_couple_live_in", label: "Couple Live-in", type: "boolean", clientOnly: true, hiddenFromExplorer: true },
  },
  searchColumns: ["name", "phone", "work_area", "address_area"],
  defaultSort: { column: "created_at", ascending: false },
  baseFilter: (qb) => qb.is("deleted_at", null),
};
