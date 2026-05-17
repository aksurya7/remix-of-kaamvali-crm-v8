// Phase C.3 — Saved views (local user-only persistence)
// Each entity gets its own localStorage namespace. Views capture: search,
// applied filters, and an optional `extra` blob (e.g. quick-service selection)
// so pages can fully restore their state.
import { useCallback, useEffect, useState } from "react";
import type { AppliedFilter } from "@/lib/filters/types";

export interface SavedView {
  id: string;
  name: string;
  search: string;
  filters: AppliedFilter[];
  extra?: any;
  createdAt: number;
}

function storageKey(entity: string) {
  return `kv:views:${entity}`;
}

function load(entity: string): SavedView[] {
  try {
    const raw = localStorage.getItem(storageKey(entity));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persist(entity: string, views: SavedView[]) {
  try {
    localStorage.setItem(storageKey(entity), JSON.stringify(views));
  } catch {
    /* quota — silent */
  }
}

export function useSavedViews(entity: string) {
  const [views, setViews] = useState<SavedView[]>(() => load(entity));

  useEffect(() => {
    setViews(load(entity));
  }, [entity]);

  const saveView = useCallback(
    (input: Omit<SavedView, "id" | "createdAt">) => {
      const view: SavedView = {
        ...input,
        id: crypto.randomUUID(),
        createdAt: Date.now(),
      };
      const next = [view, ...views].slice(0, 20);
      setViews(next);
      persist(entity, next);
      return view;
    },
    [views, entity],
  );

  const deleteView = useCallback(
    (id: string) => {
      const next = views.filter((v) => v.id !== id);
      setViews(next);
      persist(entity, next);
    },
    [views, entity],
  );

  const renameView = useCallback(
    (id: string, name: string) => {
      const next = views.map((v) => (v.id === id ? { ...v, name } : v));
      setViews(next);
      persist(entity, next);
    },
    [views, entity],
  );

  return { views, saveView, deleteView, renameView };
}
