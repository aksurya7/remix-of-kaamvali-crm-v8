import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface SalaryPreset {
  id: string;
  work_type: string;
  amount: number;
  sort_order: number;
  is_active: boolean;
}

/**
 * Fetch salary presets, optionally filtered by work_type.
 * Returns active presets sorted by amount ascending.
 */
export function useSalaryPresets(workType?: string) {
  const [presets, setPresets] = useState<SalaryPreset[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchPresets = useCallback(async () => {
    setLoading(true);
    let q = (supabase.from as any)("salary_presets")
      .select("*")
      .eq("is_active", true)
      .order("amount", { ascending: true });
    if (workType) q = q.eq("work_type", workType);
    const { data } = await q;
    setPresets((data as SalaryPreset[]) || []);
    setLoading(false);
  }, [workType]);

  useEffect(() => {
    fetchPresets();
  }, [fetchPresets]);

  return { presets, loading, refresh: fetchPresets };
}
