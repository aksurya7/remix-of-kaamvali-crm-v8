import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { resolveField, shapeOf, type ResolvedValue } from "@/lib/profileFieldResolver";

export { resolveField, shapeOf };
export type { ResolvedValue };

export type DisplayType =
  | "text" | "chip" | "list" | "badge"
  | "currency" | "date" | "boolean" | "image" | "phone";

export interface ProfileSection {
  id: string;
  entity_type: "maid" | "client";
  section_key: string;
  label: string;
  order_index: number;
  is_visible_internal: boolean;
  is_visible_client: boolean;
  is_active: boolean;
}

export interface ProfileField {
  id: string;
  entity_type: "maid" | "client";
  section_key: string;
  field_key: string;
  label: string;
  display_type: DisplayType;
  order_index: number;
  is_visible_internal: boolean;
  is_visible_client: boolean;
  is_active: boolean;
}

export interface RenderableSection extends ProfileSection {
  fields: ProfileField[];
}

/**
 * Fetch profile config for an entity, scoped to a viewer.
 * - viewer="internal" → uses is_visible_internal
 * - viewer="client"   → uses is_visible_client (public-facing)
 *
 * Returns ordered, filtered sections each containing their visible fields.
 */
export function useProfileConfig(
  entityType: "maid" | "client",
  viewer: "internal" | "client" = "internal"
) {
  const [sections, setSections] = useState<RenderableSection[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const [{ data: secs }, { data: flds }] = await Promise.all([
        supabase.from("profile_sections" as any)
          .select("*").eq("entity_type", entityType).eq("is_active", true)
          .order("order_index"),
        supabase.from("profile_fields" as any)
          .select("*").eq("entity_type", entityType).eq("is_active", true)
          .order("order_index"),
      ]);
      if (cancelled) return;

      const visKey = viewer === "client" ? "is_visible_client" : "is_visible_internal";
      const visibleSecs = ((secs as any) || []).filter((s: any) => s[visKey]);
      const visibleFlds = ((flds as any) || []).filter((f: any) => f[visKey]);

      const merged: RenderableSection[] = visibleSecs.map((s: ProfileSection) => ({
        ...s,
        fields: visibleFlds.filter((f: ProfileField) => f.section_key === s.section_key),
      })).filter((s: RenderableSection) => s.fields.length > 0);

      setSections(merged);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [entityType, viewer]);

  return { sections, loading };
}

/**
 * Format a resolved value for plain-text display.
 * Pass values through `resolveField(entity, field_key)` first.
 * UI components that need rich rendering (groups/kv/items) should branch on
 * the value's shape via `shapeOf()` instead of using this helper.
 */
export function formatValue(value: ResolvedValue | any, type: DisplayType): string | string[] | null {
  if (value == null || value === "") return null;

  // Structured shapes from resolver — flatten to readable text
  if (typeof value === "object" && !Array.isArray(value)) {
    if ("groups" in value) {
      return Object.entries((value as any).groups).map(
        ([k, v]) => `${k}: ${(v as string[]).join(", ")}`
      );
    }
    if ("kv" in value) {
      return (value as any).kv.map((p: any) => `${p.label}: ${p.value}`);
    }
    if ("items" in value) {
      return (value as any).items.map((i: any) => i.label);
    }
  }

  switch (type) {
    case "currency":
      return typeof value === "number" ? `₹${value.toLocaleString()}` : String(value);
    case "boolean":
      return value ? "Yes" : "No";
    case "date":
      try { return new Date(value).toLocaleDateString(); } catch { return String(value); }
    case "chip":
    case "list":
      if (Array.isArray(value)) return value.map(String);
      if (typeof value === "object") return Object.entries(value).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : v}`);
      return [String(value)];
    default:
      if (Array.isArray(value)) return value.map(String);
      return String(value);
  }
}
