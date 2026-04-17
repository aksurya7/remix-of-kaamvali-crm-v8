import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ServiceType } from "@/types/maid";

export interface CustomSkill {
  id: string;
  name: string;
  service_type: string;
  parent_id: string | null;
  is_active: boolean;
  sort_order: number;
}

// Hybrid: loads DB skills, falls back to static defaults
export function useSkills(serviceType?: ServiceType) {
  const [dbSkills, setDbSkills] = useState<CustomSkill[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchSkills = useCallback(async () => {
    setLoading(true);
    let query = supabase.from("custom_skills").select("*").eq("is_active", true).order("sort_order");
    if (serviceType) query = query.eq("service_type", serviceType);
    const { data } = await query;
    setDbSkills((data as any[] as CustomSkill[]) || []);
    setLoading(false);
  }, [serviceType]);

  useEffect(() => { fetchSkills(); }, [fetchSkills]);

  // DB-only: returns skills strictly from custom_skills table
  const getSkillsForService = useCallback((svc: ServiceType): string[] => {
    return dbSkills.filter(s => s.service_type === svc).map(s => s.name);
  }, [dbSkills]);

  return { dbSkills, loading, getSkillsForService, refetch: fetchSkills };
}

// Admin: full CRUD
export function useSkillsAdmin() {
  const [skills, setSkills] = useState<CustomSkill[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from("custom_skills").select("*").order("sort_order");
    setSkills((data as any[] as CustomSkill[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const addSkill = async (name: string, service_type: string, parent_id?: string) => {
    const maxSort = skills.filter(s => s.service_type === service_type).length;
    const { error } = await supabase.from("custom_skills").insert({
      name, service_type, parent_id: parent_id || null, sort_order: maxSort,
    } as any);
    if (!error) await fetchAll();
    return !error;
  };

  const updateSkill = async (id: string, updates: Partial<Pick<CustomSkill, "name" | "is_active" | "sort_order">>) => {
    const { error } = await supabase.from("custom_skills").update(updates as any).eq("id", id);
    if (!error) await fetchAll();
    return !error;
  };

  const deleteSkill = async (id: string) => {
    const { error } = await supabase.from("custom_skills").delete().eq("id", id);
    if (!error) await fetchAll();
    return !error;
  };

  return { skills, loading, addSkill, updateSkill, deleteSkill, refetch: fetchAll };
}

// Suggestions hook
export interface FieldSuggestion {
  id: string;
  field_name: string;
  value: string;
  created_by: string;
  status: string;
  created_at: string;
}

export function useSuggestions() {
  const [suggestions, setSuggestions] = useState<FieldSuggestion[]>([]);

  const fetch = useCallback(async () => {
    const { data } = await supabase.from("field_suggestions").select("*").order("created_at", { ascending: false });
    setSuggestions((data as any[] as FieldSuggestion[]) || []);
  }, []);

  useEffect(() => { fetch(); }, [fetch]);

  const addSuggestion = async (field_name: string, value: string) => {
    await supabase.from("field_suggestions").insert({ field_name, value } as any);
    await fetch();
  };

  const updateStatus = async (id: string, status: string) => {
    await supabase.from("field_suggestions").update({ status } as any).eq("id", id);
    await fetch();
  };

  return { suggestions, addSuggestion, updateStatus, refetch: fetch };
}
