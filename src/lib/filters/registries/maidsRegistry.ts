// Phase C.1 — Maids field registry (Phase C.3.2: annotated for discovery)
import type { FieldRegistry } from "../types";

export const maidsRegistry: FieldRegistry = {
  entity: "maids",
  fields: {
    // Identity
    name:               { key: "name", column: "name", label: "Name", type: "text", operators: ["ilike"], category: "Identity", icon: "👤", displayPriority: 10 },
    phone:              { key: "phone", column: "phone", label: "Phone", type: "text", operators: ["ilike", "eq"], category: "Identity", icon: "📞", displayPriority: 20 },

    // Personal
    gender:             { key: "gender", column: "gender", label: "Gender", type: "select", operators: ["eq"], category: "Personal", icon: "⚧", displayPriority: 10,
      options: [
        { value: "female", label: "Female" },
        { value: "male", label: "Male" },
        { value: "other", label: "Other" },
      ] },
    age:                { key: "age", column: "age", label: "Age", type: "number", operators: ["gte", "lte", "between"], category: "Personal", icon: "🎂", displayPriority: 20 },
    religion:           { key: "religion", column: "religion", label: "Religion", type: "text", operators: ["eq", "ilike"], category: "Personal", icon: "🕊️", displayPriority: 30 },
    marital_status:     { key: "marital_status", column: "marital_status", label: "Marital Status", type: "select", operators: ["eq"], category: "Personal", icon: "💍", displayPriority: 40,
      options: [
        { value: "single", label: "Single" },
        { value: "married", label: "Married" },
        { value: "divorced", label: "Divorced" },
        { value: "widowed", label: "Widowed" },
      ] },

    // Work
    work_area:          { key: "work_area", column: "work_area", label: "Location", type: "text", operators: ["ilike"], category: "Work", icon: "📍", displayPriority: 10 },
    work_type:          { key: "work_type", column: "work_type", label: "Work Type", type: "select", operators: ["eq", "in"], category: "Work", icon: "⏱️", displayPriority: 20,
      options: [
        { value: "full_time", label: "Full Time" },
        { value: "part_time", label: "Part Time" },
        { value: "live_in", label: "Live In" },
      ] },
    work_hours:         { key: "work_hours", column: "work_hours", label: "Hours", type: "text", operators: ["eq", "in"], category: "Work", icon: "🕐", displayPriority: 30 },
    worker_type:        { key: "worker_type", column: "worker_type", label: "Worker Type", type: "select", operators: ["eq"], category: "Work", icon: "👥", displayPriority: 40,
      options: [
        { value: "single_female", label: "Single Female" },
        { value: "single_male", label: "Single Male" },
        { value: "couple", label: "Couple" },
      ] },
    services:           { key: "services", column: "services", label: "Services", type: "array-contains", operators: ["contains", "overlaps"], category: "Work", icon: "🧹", displayPriority: 50, quickFilter: true },
    primary_service:    { key: "primary_service", column: "primary_service", label: "Primary Service", type: "select", operators: ["eq"], category: "Work", icon: "⭐", displayPriority: 60 },
    experience_years:   { key: "experience_years", column: "experience_years", label: "Experience (yrs)", type: "number", operators: ["gte", "lte", "between"], category: "Work", icon: "📅", displayPriority: 70 },

    // Financial
    salary_expectation: { key: "salary_expectation", column: "salary_expectation", label: "Salary", type: "number", operators: ["gte", "lte", "between"], category: "Financial", icon: "💰", displayPriority: 10 },

    // Status
    status:             { key: "status", column: "status", label: "Status", type: "select", operators: ["eq", "in"], category: "Status", icon: "📌", displayPriority: 10, quickFilter: true,
      options: [
        { value: "active", label: "Active" },
        { value: "inactive", label: "Inactive" },
        { value: "hired", label: "Hired" },
        { value: "blacklisted", label: "Blacklisted" },
      ] },
    is_blacklisted:     { key: "is_blacklisted", column: "is_blacklisted", label: "Blacklisted", type: "boolean", operators: ["eq"], category: "Status", icon: "🚫", displayPriority: 20 },

    // Operational
    created_at:         { key: "created_at", column: "created_at", label: "Created", type: "date", operators: ["gte", "lte", "between"], category: "Operational", icon: "📆", displayPriority: 10 },

    // Synthetic client-only — hidden from cross-entity Filters
    couple_skill:       { key: "couple_skill", column: "_couple_skill", label: "Couple Skill", type: "text", clientOnly: true, hiddenFromExplorer: true },
    couple_live_in:     { key: "couple_live_in", column: "_couple_live_in", label: "Couple Live-in", type: "boolean", clientOnly: true, hiddenFromExplorer: true },
  },
  searchColumns: ["name", "phone", "work_area"],
  defaultSort: { column: "created_at", ascending: false },
  baseFilter: (qb) => qb.is("deleted_at", null),
};
