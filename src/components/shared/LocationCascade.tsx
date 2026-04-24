import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Label } from "@/components/ui/label";
import { Combobox } from "@/components/ui/combobox-input";
import { Loader2 } from "lucide-react";

export interface LocationValue {
  country?: string | null;
  state?: string | null;
  city?: string | null;
  area?: string | null;
  pincode?: string | null;
  /** Country dial code resolved from selected country (e.g. "+91"). Read-only output. */
  dial_code?: string | null;
}

interface Props {
  value: LocationValue;
  onChange: (next: LocationValue) => void;
  required?: boolean;
  /** Hide the country row (when country is captured elsewhere, e.g. phone block) */
  hideCountry?: boolean;
  compact?: boolean;
  labelPrefix?: string;
}

interface Row { id: string; name: string; dial_code?: string; pincode?: string | null }

/**
 * Global cascading location selector.
 * Reads from countries → states → cities → areas master tables.
 * Allows free-text entry that gets routed to admin approval (kept as text in value; admin can later promote).
 */
export default function LocationCascade({ value, onChange, required, hideCountry, compact, labelPrefix = "" }: Props) {
  const [countries, setCountries] = useState<Row[]>([]);
  const [states, setStates] = useState<Row[]>([]);
  const [cities, setCities] = useState<Row[]>([]);
  const [areas, setAreas] = useState<Row[]>([]);
  const [loading, setLoading] = useState({ c: false, s: false, ci: false, a: false });

  // Load countries
  useEffect(() => {
    setLoading((p) => ({ ...p, c: true }));
    supabase.from("countries").select("id,name,dial_code").eq("is_active", true).order("sort_order")
      .then(({ data }) => {
        setCountries((data || []) as Row[]);
        // Default to India if value empty
        if (!value.country && data?.length) {
          const india = (data as Row[]).find((c) => c.name === "India") || (data as Row[])[0];
          onChange({ ...value, country: india.name, dial_code: india.dial_code || null });
        }
        setLoading((p) => ({ ...p, c: false }));
      });
  }, []);

  // States for selected country
  useEffect(() => {
    if (!value.country) { setStates([]); return; }
    setLoading((p) => ({ ...p, s: true }));
    (async () => {
      const { data: c } = await supabase.from("countries").select("id,dial_code").eq("name", value.country!).maybeSingle();
      if (!c) { setStates([]); setLoading((p) => ({ ...p, s: false })); return; }
      // Sync dial code if it changed
      if (c.dial_code && c.dial_code !== value.dial_code) {
        onChange({ ...value, dial_code: c.dial_code });
      }
      const { data: s } = await supabase.from("states").select("id,name").eq("country_id", c.id).eq("is_active", true).order("sort_order");
      setStates((s || []) as Row[]);
      setLoading((p) => ({ ...p, s: false }));
    })();
  }, [value.country]);

  // Cities for selected state
  useEffect(() => {
    if (!value.state || !value.country) { setCities([]); return; }
    setLoading((p) => ({ ...p, ci: true }));
    (async () => {
      const { data: c } = await supabase.from("countries").select("id").eq("name", value.country!).maybeSingle();
      if (!c) { setCities([]); setLoading((p) => ({ ...p, ci: false })); return; }
      const { data: st } = await supabase.from("states").select("id").eq("country_id", c.id).eq("name", value.state!).maybeSingle();
      if (!st) { setCities([]); setLoading((p) => ({ ...p, ci: false })); return; }
      const { data: cit } = await supabase.from("cities").select("id,name").eq("state_id", st.id).eq("is_active", true).order("sort_order");
      setCities((cit || []) as Row[]);
      setLoading((p) => ({ ...p, ci: false }));
    })();
  }, [value.state, value.country]);

  // Areas for selected city
  useEffect(() => {
    if (!value.city || !value.state) { setAreas([]); return; }
    setLoading((p) => ({ ...p, a: true }));
    (async () => {
      const { data: c } = await supabase.from("countries").select("id").eq("name", value.country!).maybeSingle();
      const { data: st } = c ? await supabase.from("states").select("id").eq("country_id", c.id).eq("name", value.state!).maybeSingle() : { data: null } as any;
      const { data: ci } = st ? await supabase.from("cities").select("id").eq("state_id", st.id).eq("name", value.city!).maybeSingle() : { data: null } as any;
      if (!ci) { setAreas([]); setLoading((p) => ({ ...p, a: false })); return; }
      const { data: ar } = await supabase.from("areas").select("id,name,pincode").eq("city_id", ci.id).eq("is_active", true).order("sort_order");
      setAreas((ar || []) as Row[]);
      setLoading((p) => ({ ...p, a: false }));
    })();
  }, [value.city, value.state, value.country]);

  // Auto-fill pincode when area is picked & has pincode
  useEffect(() => {
    if (!value.area) return;
    const match = areas.find((a) => a.name === value.area);
    if (match?.pincode && match.pincode !== value.pincode) {
      onChange({ ...value, pincode: match.pincode });
    }
  }, [value.area, areas]);

  // Suggest a new value back to admin (logged in field_suggestions)
  const suggest = async (fieldName: string, val: string) => {
    if (!val?.trim()) return;
    await supabase.from("field_suggestions").insert({ field_name: fieldName, value: val.trim(), status: "pending" });
  };

  const countryOpts = useMemo(() => countries.map((c) => c.name), [countries]);
  const stateOpts = useMemo(() => states.map((s) => s.name), [states]);
  const cityOpts = useMemo(() => cities.map((c) => c.name), [cities]);
  const areaOpts = useMemo(() => areas.map((a) => a.name), [areas]);

  const cls = compact ? "grid gap-2 sm:grid-cols-2" : "grid gap-3 sm:grid-cols-2";

  return (
    <div className={cls}>
      {!hideCountry && (
        <div className="space-y-1">
          <Label className="text-xs">{labelPrefix}Country {required && "*"}</Label>
          <Combobox
            options={countryOpts}
            value={value.country || ""}
            onChange={(v) => onChange({ country: v, state: null, city: null, area: null, pincode: null, dial_code: null })}
            placeholder={loading.c ? "Loading..." : "Select country"}
            allowCustom={false}
          />
        </div>
      )}
      <div className="space-y-1">
        <Label className="text-xs">{labelPrefix}State {required && "*"}</Label>
        <Combobox
          options={stateOpts}
          value={value.state || ""}
          onChange={(v) => {
            if (v && !stateOpts.includes(v)) suggest("state", v);
            onChange({ ...value, state: v, city: null, area: null, pincode: null });
          }}
          placeholder={!value.country ? "Select country first" : loading.s ? "Loading..." : "Select / type state"}
          allowCustom
          disabled={!value.country}
        />
      </div>
      <div className="space-y-1">
        <Label className="text-xs">{labelPrefix}City {required && "*"}</Label>
        <Combobox
          options={cityOpts}
          value={value.city || ""}
          onChange={(v) => {
            if (v && !cityOpts.includes(v)) suggest("city", v);
            onChange({ ...value, city: v, area: null, pincode: null });
          }}
          placeholder={!value.state ? "Select state first" : loading.ci ? "Loading..." : "Select / type city"}
          allowCustom
          disabled={!value.state}
        />
      </div>
      <div className="space-y-1">
        <Label className="text-xs">{labelPrefix}Area / Locality</Label>
        <Combobox
          options={areaOpts}
          value={value.area || ""}
          onChange={(v) => {
            if (v && !areaOpts.includes(v)) suggest("area", v);
            onChange({ ...value, area: v });
          }}
          placeholder={!value.city ? "Select city first" : loading.a ? "Loading..." : "Select / type area"}
          allowCustom
          disabled={!value.city}
        />
      </div>
      <div className="space-y-1">
        <Label className="text-xs">{labelPrefix}Pincode</Label>
        <input
          inputMode="numeric"
          maxLength={6}
          className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
          placeholder="6-digit"
          value={value.pincode || ""}
          onChange={(e) => onChange({ ...value, pincode: e.target.value.replace(/\D/g, "").slice(0, 6) })}
        />
      </div>
    </div>
  );
}
