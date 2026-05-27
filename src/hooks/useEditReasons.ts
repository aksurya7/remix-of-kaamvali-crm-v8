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

let cachedReasons: EditReason[] | null = null;
let inFlightReasonsPromise: Promise<EditReason[]> | null = null;

async function fetchAllReasons(force = false): Promise<EditReason[]> {
  if (!force && cachedReasons) return cachedReasons;
  if (!force && inFlightReasonsPromise) return inFlightReasonsPromise;

  inFlightReasonsPromise = (supabase.from as any)("edit_reasons")
    .select("*")
    .eq("is_active", true)
    .order("category", { ascending: true })
    .order("sort_order", { ascending: true })
    .then(({ data }: { data: EditReason[] | null }) => {
      cachedReasons = data || [];
      inFlightReasonsPromise = null;
      return cachedReasons;
    })
    .catch((error: unknown) => {
      inFlightReasonsPromise = null;
      throw error;
    });

  return inFlightReasonsPromise;
}

/**
 * Reasons for a given category, falling back to "general" if a category-specific
 * vocabulary is not configured. Always include "general" as a secondary pool.
 */
export function useEditReasons(category: EditReasonCategory = "general") {
  const [all, setAll] = useState<EditReason[]>(cachedReasons || []);
  const [loading, setLoading] = useState(!cachedReasons);

  const refetch = useCallback(async () => {
    setLoading(true);
    const data = await fetchAllReasons(true);
    setAll(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;

    fetchAllReasons()
      .then((data) => {
        if (!active) return;
        setAll(data);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setAll([]);
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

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
