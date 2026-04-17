import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { SERVICE_LABELS, SERVICE_ICONS } from "@/types/maid";

export interface ServiceCategory {
  key: string;
  label: string;
  icon: string;
  sort_order: number;
  is_active: boolean;
}

const STATIC_FALLBACK: ServiceCategory[] = Object.entries(SERVICE_LABELS).map(([key, label], i) => ({
  key,
  label,
  icon: SERVICE_ICONS[key as keyof typeof SERVICE_ICONS] || "🔧",
  sort_order: i,
  is_active: true,
}));

export function useServiceCategories() {
  const [categories, setCategories] = useState<ServiceCategory[]>(STATIC_FALLBACK);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    const { data, error } = await supabase
      .from("service_categories")
      .select("key, label, icon, sort_order, is_active")
      .eq("is_active", true)
      .order("sort_order");

    if (!error && data && data.length > 0) {
      setCategories(data as ServiceCategory[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetch();
    const channel = supabase
      .channel(`service_categories_changes_${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "service_categories" }, () => {
        fetch();
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [fetch]);

  const labelMap: Record<string, string> = {};
  const iconMap: Record<string, string> = {};
  categories.forEach((c) => {
    labelMap[c.key] = c.label;
    iconMap[c.key] = c.icon;
  });

  return { categories, loading, refetch: fetch, labelMap, iconMap, keys: categories.map((c) => c.key) };
}
