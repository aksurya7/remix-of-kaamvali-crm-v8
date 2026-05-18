import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

// ── Types ──────────────────────────────────────────────
// Phase Foundation.1: all vocabulary rows carry system/locked/default flags.
export interface SystemFlags {
  is_system?: boolean;
  is_locked?: boolean;
  is_default?: boolean;
}

export interface Religion extends SystemFlags {
  id: string;
  name: string;
  is_active: boolean;
  sort_order: number;
}

export interface Community extends SystemFlags {
  id: string;
  religion_id: string;
  name: string;
  is_active: boolean;
  sort_order: number;
}

export interface Gender extends SystemFlags {
  id: string;
  name: string;
  is_active: boolean;
  sort_order: number;
}

export interface WorkType extends SystemFlags {
  id: string;
  name: string;
  key: string;
  is_active: boolean;
  sort_order: number;
}

// ── Religions Hook ─────────────────────────────────────
export function useReligions() {
  const [religions, setReligions] = useState<Religion[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("religions")
      .select("*")
      .eq("is_active", true)
      .order("sort_order");
    setReligions((data as any[] as Religion[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => { fetch(); }, [fetch]);

  return { religions, loading, refetch: fetch, names: religions.map(r => r.name) };
}

// ── Communities Hook ───────────────────────────────────
export function useCommunities(religionName?: string) {
  const [communities, setCommunities] = useState<Community[]>([]);
  const [religions, setReligions] = useState<Religion[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    setLoading(true);
    // Fetch religions to map name→id
    const { data: relData } = await supabase
      .from("religions")
      .select("id, name")
      .eq("is_active", true);
    setReligions((relData as any[] as Religion[]) || []);

    let query = supabase
      .from("communities")
      .select("*")
      .eq("is_active", true)
      .order("sort_order");

    if (religionName && relData) {
      const rel = (relData as any[]).find(r => r.name === religionName);
      if (rel) query = query.eq("religion_id", rel.id);
    }

    const { data } = await query;
    setCommunities((data as any[] as Community[]) || []);
    setLoading(false);
  }, [religionName]);

  useEffect(() => { fetch(); }, [fetch]);

  return { communities, loading, refetch: fetch, names: communities.map(c => c.name) };
}

// ── Genders Hook ───────────────────────────────────────
export function useGenders() {
  const [genders, setGenders] = useState<Gender[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("genders")
      .select("*")
      .eq("is_active", true)
      .order("sort_order");
    setGenders((data as any[] as Gender[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => { fetch(); }, [fetch]);

  return { genders, loading, refetch: fetch, names: genders.map(g => g.name) };
}

// ── Work Types Hook ────────────────────────────────────
export function useWorkTypes() {
  const [workTypes, setWorkTypes] = useState<WorkType[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("work_types")
      .select("*")
      .eq("is_active", true)
      .order("sort_order");
    setWorkTypes((data as any[] as WorkType[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => { fetch(); }, [fetch]);

  return {
    workTypes,
    loading,
    refetch: fetch,
    keys: workTypes.map(w => w.key),
    keyLabelMap: Object.fromEntries(workTypes.map(w => [w.key, w.name])),
  };
}

// ── Types for Cuisines ────────────────────────────────
export interface Cuisine {
  id: string;
  name: string;
  is_active: boolean;
  sort_order: number;
  service_key?: string;
}

export interface Dish {
  id: string;
  cuisine_id: string;
  name: string;
  is_active: boolean;
  sort_order: number;
}

// ── Cuisines Hook (optionally filtered by service_key) ──
export function useCuisines(serviceKey?: string) {
  const [cuisines, setCuisines] = useState<Cuisine[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("cuisines")
      .select("*")
      .eq("is_active", true)
      .order("sort_order");
    let filtered = (data as any[] as Cuisine[]) || [];
    if (serviceKey) filtered = filtered.filter(c => (c as any).service_key === serviceKey);
    setCuisines(filtered);
    setLoading(false);
  }, [serviceKey]);

  useEffect(() => { fetch(); }, [fetch]);

  return { cuisines, loading, refetch: fetch, names: cuisines.map(c => c.name) };
}

// ── Dishes Hook ───────────────────────────────────────
export function useDishes(cuisineName?: string) {
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [cuisines, setCuisines] = useState<Cuisine[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    setLoading(true);
    const { data: cData } = await supabase
      .from("cuisines")
      .select("id, name")
      .eq("is_active", true);
    setCuisines((cData as any[] as Cuisine[]) || []);

    let query = supabase
      .from("dishes")
      .select("*")
      .eq("is_active", true)
      .order("sort_order");

    if (cuisineName && cData) {
      const c = (cData as any[]).find(r => r.name === cuisineName);
      if (c) query = query.eq("cuisine_id", c.id);
    }

    const { data } = await query;
    setDishes((data as any[] as Dish[]) || []);
    setLoading(false);
  }, [cuisineName]);

  useEffect(() => { fetch(); }, [fetch]);

  return { dishes, loading, refetch: fetch, names: dishes.map(d => d.name) };
}

// ── Admin CRUD Hooks ───────────────────────────────────

export function useReligionsAdmin() {
  const [religions, setReligions] = useState<Religion[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from("religions").select("*").order("sort_order");
    setReligions((data as any[] as Religion[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const add = async (name: string) => {
    const maxSort = religions.length;
    const { error } = await supabase.from("religions").insert({ name, sort_order: maxSort } as any);
    if (!error) await fetchAll();
    return !error;
  };

  const update = async (id: string, updates: Partial<Pick<Religion, "name" | "is_active" | "sort_order">>) => {
    const { error } = await supabase.from("religions").update(updates as any).eq("id", id);
    if (!error) await fetchAll();
    return !error;
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from("religions").delete().eq("id", id);
    if (!error) await fetchAll();
    return !error;
  };

  return { religions, loading, add, update, remove, refetch: fetchAll };
}

export function useCommunitiesAdmin(religionId?: string) {
  const [communities, setCommunities] = useState<Community[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    let query = supabase.from("communities").select("*").order("sort_order");
    if (religionId) query = query.eq("religion_id", religionId);
    const { data } = await query;
    setCommunities((data as any[] as Community[]) || []);
    setLoading(false);
  }, [religionId]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const add = async (name: string, religion_id: string) => {
    const maxSort = communities.filter(c => c.religion_id === religion_id).length;
    const { error } = await supabase.from("communities").insert({ name, religion_id, sort_order: maxSort } as any);
    if (!error) await fetchAll();
    return !error;
  };

  const update = async (id: string, updates: Partial<Pick<Community, "name" | "is_active" | "sort_order">>) => {
    const { error } = await supabase.from("communities").update(updates as any).eq("id", id);
    if (!error) await fetchAll();
    return !error;
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from("communities").delete().eq("id", id);
    if (!error) await fetchAll();
    return !error;
  };

  return { communities, loading, add, update, remove, refetch: fetchAll };
}

export function useGendersAdmin() {
  const [genders, setGenders] = useState<Gender[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from("genders").select("*").order("sort_order");
    setGenders((data as any[] as Gender[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const add = async (name: string) => {
    const maxSort = genders.length;
    const { error } = await supabase.from("genders").insert({ name, sort_order: maxSort } as any);
    if (!error) await fetchAll();
    return !error;
  };

  const update = async (id: string, updates: Partial<Pick<Gender, "name" | "is_active" | "sort_order">>) => {
    const { error } = await supabase.from("genders").update(updates as any).eq("id", id);
    if (!error) await fetchAll();
    return !error;
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from("genders").delete().eq("id", id);
    if (!error) await fetchAll();
    return !error;
  };

  return { genders, loading, add, update, remove, refetch: fetchAll };
}

export function useWorkTypesAdmin() {
  const [workTypes, setWorkTypes] = useState<WorkType[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from("work_types").select("*").order("sort_order");
    setWorkTypes((data as any[] as WorkType[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const add = async (name: string, key: string) => {
    const maxSort = workTypes.length;
    const { error } = await supabase.from("work_types").insert({ name, key, sort_order: maxSort } as any);
    if (!error) await fetchAll();
    return !error;
  };

  const update = async (id: string, updates: Partial<Pick<WorkType, "name" | "key" | "is_active" | "sort_order">>) => {
    const { error } = await supabase.from("work_types").update(updates as any).eq("id", id);
    if (!error) await fetchAll();
    return !error;
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from("work_types").delete().eq("id", id);
    if (!error) await fetchAll();
    return !error;
  };

  return { workTypes, loading, add, update, remove, refetch: fetchAll };
}

export function useCuisinesAdmin(serviceKey?: string) {
  const [cuisines, setCuisines] = useState<Cuisine[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from("cuisines").select("*").order("sort_order");
    let filtered = (data as any[] as Cuisine[]) || [];
    if (serviceKey) filtered = filtered.filter(c => (c as any).service_key === serviceKey);
    setCuisines(filtered);
    setLoading(false);
  }, [serviceKey]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const add = async (name: string) => {
    const maxSort = cuisines.length;
    const { error } = await supabase.from("cuisines").insert({ name, sort_order: maxSort, service_key: serviceKey || 'cook' } as any);
    if (!error) await fetchAll();
    return !error;
  };

  const update = async (id: string, updates: Partial<Pick<Cuisine, "name" | "is_active" | "sort_order">>) => {
    const { error } = await supabase.from("cuisines").update(updates as any).eq("id", id);
    if (!error) await fetchAll();
    return !error;
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from("cuisines").delete().eq("id", id);
    if (!error) await fetchAll();
    return !error;
  };

  return { cuisines, loading, add, update, remove, refetch: fetchAll };
}

// ── Service Categories Admin Hook ─────────────────────
export function useServiceCategoriesAdmin() {
  const [services, setServices] = useState<{ id: string; key: string; label: string; icon: string; is_active: boolean; sort_order: number }[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from("service_categories").select("*").order("sort_order");
    setServices((data as any[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const add = async (label: string, key: string, icon: string): Promise<{ ok: boolean; error?: string }> => {
    const normKey = key.toLowerCase().trim();
    const normLabel = label.trim();
    console.log("[service_categories] add() called", { label: normLabel, key: normKey, icon });
    const maxSort = services.length;
    const payload = { label: normLabel, key: normKey, icon, sort_order: maxSort };
    const { data, error } = await supabase.from("service_categories").insert(payload as any).select();
    console.log("[service_categories] insert response", { data, error });
    if (error) return { ok: false, error: error.message };
    await fetchAll();
    return { ok: true };
  };

  const update = async (id: string, updates: any) => {
    const { error } = await supabase.from("service_categories").update(updates as any).eq("id", id);
    if (!error) await fetchAll();
    return !error;
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from("service_categories").delete().eq("id", id);
    if (!error) await fetchAll();
    return !error;
  };

  return { services, loading, add, update, remove, refetch: fetchAll };
}

export function useDishesAdmin(cuisineId?: string) {
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    let query = supabase.from("dishes").select("*").order("sort_order");
    if (cuisineId) query = query.eq("cuisine_id", cuisineId);
    const { data } = await query;
    setDishes((data as any[] as Dish[]) || []);
    setLoading(false);
  }, [cuisineId]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const add = async (name: string, cuisine_id: string) => {
    const maxSort = dishes.filter(d => d.cuisine_id === cuisine_id).length;
    const { error } = await supabase.from("dishes").insert({ name, cuisine_id, sort_order: maxSort } as any);
    if (!error) await fetchAll();
    return !error;
  };

  const update = async (id: string, updates: Partial<Pick<Dish, "name" | "is_active" | "sort_order">>) => {
    const { error } = await supabase.from("dishes").update(updates as any).eq("id", id);
    if (!error) await fetchAll();
    return !error;
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from("dishes").delete().eq("id", id);
    if (!error) await fetchAll();
    return !error;
  };

  return { dishes, loading, add, update, remove, refetch: fetchAll };
}
