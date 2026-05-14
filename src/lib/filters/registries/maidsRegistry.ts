// Phase C.1 — Maids field registry
import type { FieldRegistry } from "../types";

export const maidsRegistry: FieldRegistry = {
  entity: "maids",
  fields: {
    name:               { key: "name", column: "name", label: "Name", type: "text", operators: ["ilike"] },
    phone:              { key: "phone", column: "phone", label: "Phone", type: "text", operators: ["ilike", "eq"] },
    work_area:          { key: "work_area", column: "work_area", label: "Location", type: "text", operators: ["ilike"] },
    work_type:          { key: "work_type", column: "work_type", label: "Work Type", type: "multi-select", operators: ["in", "eq"] },
    work_hours:         { key: "work_hours", column: "work_hours", label: "Hours", type: "select", operators: ["eq", "in"] },
    status:             { key: "status", column: "status", label: "Status", type: "select", operators: ["eq", "in"] },
    gender:             { key: "gender", column: "gender", label: "Gender", type: "select", operators: ["eq"] },
    religion:           { key: "religion", column: "religion", label: "Religion", type: "text", operators: ["eq", "ilike"] },
    worker_type:        { key: "worker_type", column: "worker_type", label: "Worker Type", type: "select", operators: ["eq"] },
    is_blacklisted:     { key: "is_blacklisted", column: "is_blacklisted", label: "Blacklisted", type: "boolean", operators: ["eq"] },
    services:           { key: "services", column: "services", label: "Services", type: "array-contains", operators: ["contains", "overlaps"] },
    salary_expectation: { key: "salary_expectation", column: "salary_expectation", label: "Salary", type: "number", operators: ["gte", "lte", "between"] },
    experience_years:   { key: "experience_years", column: "experience_years", label: "Experience", type: "number", operators: ["gte", "lte", "between"] },
    age:                { key: "age", column: "age", label: "Age", type: "number", operators: ["gte", "lte", "between"] },
    primary_service:    { key: "primary_service", column: "primary_service", label: "Primary Service", type: "select", operators: ["eq"] },
    created_at:         { key: "created_at", column: "created_at", label: "Created", type: "date", operators: ["gte", "lte", "between"] },
    couple_skill:       { key: "couple_skill", column: "_couple_skill", label: "Couple Skill", type: "text", clientOnly: true },
    couple_live_in:     { key: "couple_live_in", column: "_couple_live_in", label: "Couple Live-in", type: "boolean", clientOnly: true },
  },
  searchColumns: ["name", "phone", "work_area"],
  defaultSort: { column: "created_at", ascending: false },
  baseFilter: (qb) => qb.is("deleted_at", null),
};
