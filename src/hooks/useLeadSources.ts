import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface LeadSource {
  id: string;
  name: string;
  category: "maid" | "client" | "both";
  is_active: boolean;
  sort_order: number;
}

/**
 * Fetch lead sources, filtered by category. Pass 'maid' or 'client'.
 * Returns active sources for that category + 'both' category, sorted.
 * Live-updates via realtime subscription so admin edits reflect instantly.
 */
export function useLeadSources(category: "maid" | "client") {
  const [sources, setSources] = useState<LeadSource[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchSources = useCallback(async () => {
    setLoading(true);
    const { data } = await (supabase.from as any)("lead_sources")
      .select("*")
      .eq("is_active", true)
      .in("category", [category, "both"])
      .order("sort_order", { ascending: true });
    setSources((data as LeadSource[]) || []);
    setLoading(false);
  }, [category]);

  useEffect(() => {
    fetchSources();

    const channel = supabase
      .channel(`lead_sources_${category}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "lead_sources" },
        () => fetchSources()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchSources, category]);

  return { sources, loading, refresh: fetchSources };
}
