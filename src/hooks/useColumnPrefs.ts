// Phase C.3 — Column visibility preferences (local, per entity)
// Pages declare an OPTIONAL set of column ids and pass them to the toolbar.
// The toolbar exposes show/hide toggles; pages read `visible` to conditionally
// render parts of their row layout.
import { useCallback, useEffect, useState } from "react";

export interface ColumnDef {
  id: string;
  label: string;
  icon?: string;
  /** If true, hidden by default (opt-in). */
  optional?: boolean;
}

function storageKey(entity: string) {
  return `kv:cols:${entity}`;
}

function load(entity: string, defs: ColumnDef[]): Set<string> {
  try {
    const raw = localStorage.getItem(storageKey(entity));
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) return new Set(arr);
    }
  } catch {
    /* ignore */
  }
  return new Set(defs.filter((d) => !d.optional).map((d) => d.id));
}

export function useColumnPrefs(entity: string, defs: ColumnDef[]) {
  const [visible, setVisible] = useState<Set<string>>(() => load(entity, defs));

  useEffect(() => {
    setVisible(load(entity, defs));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entity]);

  const toggle = useCallback(
    (id: string) => {
      setVisible((prev) => {
        const next = new Set(prev);
        next.has(id) ? next.delete(id) : next.add(id);
        try {
          localStorage.setItem(storageKey(entity), JSON.stringify([...next]));
        } catch {
          /* ignore */
        }
        return next;
      });
    },
    [entity],
  );

  const reset = useCallback(() => {
    try {
      localStorage.removeItem(storageKey(entity));
    } catch {
      /* ignore */
    }
    setVisible(new Set(defs.filter((d) => !d.optional).map((d) => d.id)));
  }, [entity, defs]);

  return { visible, toggle, reset };
}
