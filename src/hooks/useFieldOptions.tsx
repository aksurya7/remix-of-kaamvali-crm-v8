import { useState, useEffect, useCallback, createContext, useContext } from "react";
import { supabase } from "@/integrations/supabase/client";
import { FIELD_DEFAULTS } from "@/data/fieldDefaults";

interface FieldOptionsContextType {
  getOptions: (fieldName: string) => string[];
  loading: boolean;
  refetch: () => Promise<void>;
}

const FieldOptionsContext = createContext<FieldOptionsContextType>({
  getOptions: (f) => FIELD_DEFAULTS[f] || [],
  loading: false,
  refetch: async () => {},
});

export function useFieldOptions() {
  return useContext(FieldOptionsContext);
}

export function FieldOptionsProvider({ children }: { children: React.ReactNode }) {
  const [approved, setApproved] = useState<Record<string, string[]>>({});
  const [disabled, setDisabled] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);

  const fetchOptions = useCallback(async () => {
    const { data } = await supabase
      .from("field_suggestions")
      .select("field_name, value, status")
      .in("status", ["approved", "disabled"]);

    const approvedMap: Record<string, string[]> = {};
    const disabledMap: Record<string, string[]> = {};

    (data || []).forEach((row: any) => {
      if (row.status === "approved") {
        if (!approvedMap[row.field_name]) approvedMap[row.field_name] = [];
        approvedMap[row.field_name].push(row.value);
      } else if (row.status === "disabled") {
        if (!disabledMap[row.field_name]) disabledMap[row.field_name] = [];
        disabledMap[row.field_name].push(row.value);
      }
    });

    setApproved(approvedMap);
    setDisabled(disabledMap);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchOptions();

    // Realtime: when admin approves a suggestion, dropdowns update without reload
    const channel = supabase
      .channel("field_suggestions_live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "field_suggestions" },
        () => {
          fetchOptions();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchOptions]);

  const getOptions = useCallback(
    (fieldName: string): string[] => {
      const staticOpts = FIELD_DEFAULTS[fieldName] || [];
      const approvedOpts = approved[fieldName] || [];
      const disabledOpts = disabled[fieldName] || [];

      // Start with static defaults, remove disabled ones
      const base = staticOpts.filter(
        (o) => !disabledOpts.some((d) => d.toLowerCase() === o.toLowerCase())
      );

      // Add approved custom options not already in base
      approvedOpts.forEach((opt) => {
        if (!base.some((b) => b.toLowerCase() === opt.toLowerCase())) {
          base.push(opt);
        }
      });

      return base;
    },
    [approved, disabled]
  );

  return (
    <FieldOptionsContext.Provider value={{ getOptions, loading, refetch: fetchOptions }}>
      {children}
    </FieldOptionsContext.Provider>
  );
}
