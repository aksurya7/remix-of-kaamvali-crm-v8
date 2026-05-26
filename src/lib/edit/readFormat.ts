// PHASE EDIT.1 — Read-mode value formatting helpers
import type { EditorInputType } from "./sectionFieldConfigs";

export function formatReadValue(value: any, input: EditorInputType): string | null {
  if (value == null || value === "") return null;
  switch (input) {
    case "boolean": return value ? "Yes" : "No";
    case "chips":
    case "multi_select":
      return Array.isArray(value) ? value.join(", ") : String(value);
    case "date": {
      try { return new Date(value).toLocaleDateString(); } catch { return String(value); }
    }
    case "number":  return String(value);
    default:        return Array.isArray(value) ? value.join(", ") : String(value);
  }
}
