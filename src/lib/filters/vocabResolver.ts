// Phase FILTER.FINAL.1 — Vocab Option Resolver
// Centralized hook that returns {value,label}[] for any seeded DB vocabulary.
// Used by ValueEditor (when a select/array field declares `vocabSource`) so
// filter dropdowns stay in sync with admin-managed lists instead of hardcoded
// `options:[]` arrays.
//
// Results are cached in-module for the session (vocab tables are small, change
// rarely, and admin edits propagate via existing realtime channels elsewhere).

import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type VocabKey =
  | "religions"
  | "communities"
  | "genders"
  | "pipeline_stages"
  | "lead_sources"
  | "lead_sources_maid"
  | "lead_sources_client"
  | "service_categories"
  | "cuisines"
  | "reason_catalog"
  | "hold_reasons"
  | "lost_reasons"
  | "marital_status"
  | "work_types"
  | "cities";

export interface VocabOption { value: string; label: string }

// Simple module-level cache: key → { ts, options }
const cache = new Map<VocabKey, { ts: number; options: VocabOption[] }>();
const TTL_MS = 5 * 60_000;

// Static fallbacks (used when DB query fails or vocab is empty)
const STATIC_FALLBACKS: Partial<Record<VocabKey, VocabOption[]>> = {
  marital_status: [
    { value: "single", label: "Single" },
    { value: "married", label: "Married" },
    { value: "divorced", label: "Divorced" },
    { value: "widowed", label: "Widowed" },
  ],
};

async function loadVocab(key: VocabKey): Promise<VocabOption[]> {
  const cached = cache.get(key);
  if (cached && Date.now() - cached.ts < TTL_MS) return cached.options;

  const opts = await fetchFromDb(key);
  const final = opts.length ? opts : (STATIC_FALLBACKS[key] ?? []);
  cache.set(key, { ts: Date.now(), options: final });
  return final;
}

async function fetchFromDb(key: VocabKey): Promise<VocabOption[]> {
  const nameToOpt = (rows: any[] | null) =>
    (rows ?? []).map((r) => ({ value: r.name, label: r.name }));

  try {
    switch (key) {
      case "religions":
      case "communities":
      case "genders":
      case "pipeline_stages":
      case "hold_reasons":
      case "lost_reasons":
      case "reason_catalog": {
        const { data } = await supabase
          .from(key as any).select("name").eq("is_active", true).order("sort_order");
        return nameToOpt(data as any[]);
      }
      case "lead_sources": {
        const { data } = await supabase
          .from("lead_sources").select("name").eq("is_active", true).order("sort_order");
        return nameToOpt(data as any[]);
      }
      case "lead_sources_maid": {
        const { data } = await supabase
          .from("lead_sources").select("name").eq("is_active", true)
          .in("category", ["maid", "both"]).order("sort_order");
        return nameToOpt(data as any[]);
      }
      case "lead_sources_client": {
        const { data } = await supabase
          .from("lead_sources").select("name").eq("is_active", true)
          .in("category", ["client", "both"]).order("sort_order");
        return nameToOpt(data as any[]);
      }
      case "service_categories": {
        const { data } = await supabase
          .from("service_categories").select("key,label").eq("is_active", true).order("sort_order");
        return (data ?? []).map((r: any) => ({ value: r.key, label: r.label }));
      }
      case "cuisines": {
        const { data } = await supabase
          .from("cuisines").select("name").eq("is_active", true).order("sort_order");
        return nameToOpt(data as any[]);
      }
      case "work_types": {
        const { data } = await supabase
          .from("work_types" as any).select("key,name").eq("is_active", true).order("sort_order");
        const rows = (data ?? []) as any[];
        if (rows.length) return rows.map((r) => ({ value: r.key, label: r.name }));
        return [
          { value: "full_time", label: "Full Time" },
          { value: "part_time", label: "Part Time" },
          { value: "live_in", label: "Live In" },
        ];
      }
      case "cities": {
        const { data } = await supabase
          .from("cities").select("name").eq("is_active", true).order("sort_order");
        return nameToOpt(data as any[]);
      }
      case "marital_status":
        return STATIC_FALLBACKS.marital_status ?? [];
    }
  } catch {
    return STATIC_FALLBACKS[key] ?? [];
  }
  return [];
}

/** Hook: load options for a vocab key. */
export function useVocabOptions(key?: VocabKey | null): { options: VocabOption[]; loading: boolean } {
  const [options, setOptions] = useState<VocabOption[]>(() => (key ? cache.get(key)?.options ?? [] : []));
  const [loading, setLoading] = useState(!!key && !cache.get(key as VocabKey));

  useEffect(() => {
    if (!key) { setOptions([]); setLoading(false); return; }
    let cancelled = false;
    setLoading(true);
    loadVocab(key).then((opts) => {
      if (!cancelled) { setOptions(opts); setLoading(false); }
    });
    return () => { cancelled = true; };
  }, [key]);

  return { options, loading };
}

/** Synchronous accessor — returns cached options or [] (used by chip formatter). */
export function getCachedVocab(key?: VocabKey | null): VocabOption[] {
  if (!key) return [];
  return cache.get(key)?.options ?? STATIC_FALLBACKS[key] ?? [];
}
