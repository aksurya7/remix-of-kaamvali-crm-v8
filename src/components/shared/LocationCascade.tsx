import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import SearchableSelectWithAdd from "./SearchableSelectWithAdd";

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
 * Free-text entries are inserted into the master table immediately AND logged
 * to field_suggestions for admin spell-check (via SearchableSelectWithAdd).
 */
export default function LocationCascade({ value, onChange, required, hideCountry, compact, labelPrefix = "" }: Props) {
  const [countries, setCountries] = useState<Row[]>([]);
  const [states, setStates] = useState<Row[]>([]);
  const [cities, setCities] = useState<Row[]>([]);
  const [areas, setAreas] = useState<Row[]>([]);
  const [countryId, setCountryId] = useState<string | null>(null);
  const [stateId, setStateId] = useState<string | null>(null);
  const [cityId, setCityId] = useState<string | null>(null);

  const loadStates = async (cId: string) => {
    const { data: s } = await supabase.from("states").select("id,name").eq("country_id", cId).eq("is_active", true).order("sort_order");
    setStates((s || []) as Row[]);
  };
  const loadCities = async (sId: string) => {
    const { data: cit } = await supabase.from("cities").select("id,name").eq("state_id", sId).eq("is_active", true).order("sort_order");
    setCities((cit || []) as Row[]);
  };
  const loadAreas = async (ciId: string) => {
    const { data: ar } = await supabase.from("areas").select("id,name,pincode").eq("city_id", ciId).eq("is_active", true).order("sort_order");
    setAreas((ar || []) as Row[]);
  };

  // Load countries
  useEffect(() => {
    supabase.from("countries").select("id,name,dial_code").eq("is_active", true).order("sort_order")
      .then(({ data }) => {
        setCountries((data || []) as Row[]);
        if (!value.country && data?.length) {
          const india = (data as Row[]).find((c) => c.name === "India") || (data as Row[])[0];
          onChange({ ...value, country: india.name, dial_code: india.dial_code || null });
        }
      });
  }, []);

  // States for selected country
  useEffect(() => {
    if (!value.country) { setStates([]); setCountryId(null); return; }
    (async () => {
      const { data: c } = await supabase.from("countries").select("id,dial_code").eq("name", value.country!).maybeSingle();
      if (!c) { setStates([]); setCountryId(null); return; }
      setCountryId(c.id);
      if (c.dial_code && c.dial_code !== value.dial_code) onChange({ ...value, dial_code: c.dial_code });
      await loadStates(c.id);
    })();
  }, [value.country]);

  // Cities for selected state
  useEffect(() => {
    if (!value.state || !countryId) { setCities([]); setStateId(null); return; }
    (async () => {
      const { data: st } = await supabase.from("states").select("id").eq("country_id", countryId).ilike("name", value.state!).maybeSingle();
      if (!st) { setCities([]); setStateId(null); return; }
      setStateId(st.id);
      await loadCities(st.id);
    })();
  }, [value.state, countryId]);

  // Areas for selected city
  useEffect(() => {
    if (!value.city || !stateId) { setAreas([]); setCityId(null); return; }
    (async () => {
      const { data: ci } = await supabase.from("cities").select("id").eq("state_id", stateId).ilike("name", value.city!).maybeSingle();
      if (!ci) { setAreas([]); setCityId(null); return; }
      setCityId(ci.id);
      await loadAreas(ci.id);
    })();
  }, [value.city, stateId]);

  // Auto-fill pincode when area is picked & has pincode
  useEffect(() => {
    if (!value.area) return;
    const match = areas.find((a) => a.name === value.area);
    if (match?.pincode && match.pincode !== value.pincode) {
      onChange({ ...value, pincode: match.pincode });
    }
  }, [value.area, areas]);

  const stateOpts = useMemo(() => states.map((s) => s.name), [states]);
  const cityOpts = useMemo(() => cities.map((c) => c.name), [cities]);
  const areaOpts = useMemo(() => areas.map((a) => a.name), [areas]);

  const cls = compact ? "grid gap-2 sm:grid-cols-2" : "grid gap-3 sm:grid-cols-2";

  return (
    <div className={cls}>
      {!hideCountry && (
        <div className="space-y-1">
          <Label className="text-xs">{labelPrefix}Country {required && "*"}</Label>
          <Select
            value={value.country || ""}
            onValueChange={(v) => onChange({ country: v, state: null, city: null, area: null, pincode: null, dial_code: null })}
          >
            <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Select country" /></SelectTrigger>
            <SelectContent>
              {countries.map((c) => (<SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>))}
            </SelectContent>
          </Select>
        </div>
      )}
      <div className="space-y-1">
        <Label className="text-xs">{labelPrefix}State {required && "*"}</Label>
        <SearchableSelectWithAdd
          value={value.state || ""}
          onChange={(v) => onChange({ ...value, state: v, city: null, area: null, pincode: null })}
          options={stateOpts}
          placeholder={!value.country ? "Select country first" : "Select state"}
          searchPlaceholder="Search or type new state..."
          disabled={!value.country}
          addNew={countryId ? {
            fieldName: "state",
            table: "states",
            extraInsert: { country_id: countryId },
            onAdded: async () => { await loadStates(countryId); },
          } : undefined}
        />
      </div>
      <div className="space-y-1">
        <Label className="text-xs">{labelPrefix}City {required && "*"}</Label>
        <SearchableSelectWithAdd
          value={value.city || ""}
          onChange={(v) => onChange({ ...value, city: v, area: null, pincode: null })}
          options={cityOpts}
          placeholder={!value.state ? "Select state first" : "Select city"}
          searchPlaceholder="Search or type new city..."
          disabled={!value.state}
          addNew={stateId ? {
            fieldName: "city",
            table: "cities",
            extraInsert: { state_id: stateId },
            onAdded: async () => { await loadCities(stateId); },
          } : undefined}
        />
      </div>
      <div className="space-y-1">
        <Label className="text-xs">{labelPrefix}Area / Locality</Label>
        <SearchableSelectWithAdd
          value={value.area || ""}
          onChange={(v) => onChange({ ...value, area: v })}
          options={areaOpts}
          placeholder={!value.city ? "Select city first" : "Select area"}
          searchPlaceholder="Search or type new area..."
          disabled={!value.city}
          addNew={cityId ? {
            fieldName: "area",
            table: "areas",
            extraInsert: { city_id: cityId },
            onAdded: async () => { await loadAreas(cityId); },
          } : undefined}
        />
      </div>
      <div className="space-y-1">
        <Label className="text-xs">{labelPrefix}Pincode</Label>
        <Input
          inputMode="numeric"
          maxLength={6}
          className="h-9 text-xs"
          placeholder="6-digit"
          value={value.pincode || ""}
          onChange={(e) => onChange({ ...value, pincode: e.target.value.replace(/\D/g, "").slice(0, 6) })}
        />
      </div>
    </div>
  );
}

