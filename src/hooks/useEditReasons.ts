// PHASE EDIT.1A — DB-driven edit reasons vocabulary
import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface EditReason {
  id: string;
  category: string;
  label: string;
  is_active: boolean;
  is_system: boolean;
  requires_note: boolean;
  sort_order: number;
}

export type EditReasonCategory = "maid" | "client" | "contract" | "payment" | "requirement" | "replacement" | "task" | "general";

/**
 * Reasons for a given category, falling back to "general" if a category-specific
 * vocabulary is not configured. Always include "general" as a secondary pool.
 */
export function useEditReasons(category: EditReasonCategory = "general") {
  const [all, setAll] = useState<EditReason[]>([]);
  const [loading, setLoading] = useState(true);

  const refetch = useCallback(async () => {
    setLoading(true);
    const { data } = await (supabase.from as any)("edit_reasons")
      .select("*")
      .eq("is_active", true)
      .order("category", { ascending: true })
      .order("sort_order", { ascending: true });
    setAll((data as EditReason[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => { refetch(); }, [refetch]);

  const scoped = all.filter((r) => r.category === category);
  const general = all.filter((r) => r.category === "general");
  // Show category-specific first, then general fillers (dedup by label)
  const seen = new Set<string>();
  const reasons = [...scoped, ...general].filter((r) => {
    const k = r.label.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  return { reasons, loading, refetch };
}
