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

const OTHER = "__other__";

/** Smart picker: shadcn Select with an "Other" option that swaps in a free-text input. */
function SmartPicker({
  options, value, onChange, placeholder, disabled, fieldName,
}: {
  options: string[]; value: string; onChange: (v: string) => void;
  placeholder: string; disabled?: boolean; fieldName: string;
}) {
  const [custom, setCustom] = useState(false);
  const [draft, setDraft] = useState("");
  const ref = useRef<HTMLInputElement>(null);

  const isCustomValue = value && !options.includes(value);

  useEffect(() => {
    if (isCustomValue && !custom) setCustom(true);
  }, [isCustomValue]);

  if (custom) {
    return (
      <div className="flex gap-1">
        <Input
          ref={ref}
          autoFocus
          className="h-9 text-xs"
          placeholder={`Type new ${fieldName}`}
          value={draft || value || ""}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={async () => {
            const v = (draft || value || "").trim();
            if (v && v !== value) {
              onChange(v);
              await supabase.from("field_suggestions").insert({ field_name: fieldName, value: v, status: "pending" });
            }
          }}
          onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
        />
        <button
          type="button"
          className="text-[10px] text-muted-foreground hover:text-foreground px-2"
          onClick={() => { setCustom(false); setDraft(""); onChange(""); }}
        >
          ↺
        </button>
      </div>
    );
  }

  return (
    <Select
      value={value || ""}
      disabled={disabled}
      onValueChange={(v) => {
        if (v === OTHER) { setCustom(true); setDraft(""); setTimeout(() => ref.current?.focus(), 50); return; }
        onChange(v);
      }}
    >
      <SelectTrigger className="h-9 text-xs"><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent className="max-h-64">
        {options.map((o) => (<SelectItem key={o} value={o}>{o}</SelectItem>))}
        <SelectItem value={OTHER}>+ Other (type new)</SelectItem>
      </SelectContent>
    </Select>
  );
}

/**
 * Global cascading location selector.
 * Reads from countries → states → cities → areas master tables.
 * Free-text "Other" entries are sent to field_suggestions for admin approval.
 */
export default function LocationCascade({ value, onChange, required, hideCountry, compact, labelPrefix = "" }: Props) {
  const [countries, setCountries] = useState<Row[]>([]);
  const [states, setStates] = useState<Row[]>([]);
  const [cities, setCities] = useState<Row[]>([]);
  const [areas, setAreas] = useState<Row[]>([]);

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
    if (!value.country) { setStates([]); return; }
    (async () => {
      const { data: c } = await supabase.from("countries").select("id,dial_code").eq("name", value.country!).maybeSingle();
      if (!c) { setStates([]); return; }
      if (c.dial_code && c.dial_code !== value.dial_code) {
        onChange({ ...value, dial_code: c.dial_code });
      }
      const { data: s } = await supabase.from("states").select("id,name").eq("country_id", c.id).eq("is_active", true).order("sort_order");
      setStates((s || []) as Row[]);
    })();
  }, [value.country]);

  // Cities for selected state
  useEffect(() => {
    if (!value.state || !value.country) { setCities([]); return; }
    (async () => {
      const { data: c } = await supabase.from("countries").select("id").eq("name", value.country!).maybeSingle();
      if (!c) { setCities([]); return; }
      const { data: st } = await supabase.from("states").select("id").eq("country_id", c.id).eq("name", value.state!).maybeSingle();
      if (!st) { setCities([]); return; }
      const { data: cit } = await supabase.from("cities").select("id,name").eq("state_id", st.id).eq("is_active", true).order("sort_order");
      setCities((cit || []) as Row[]);
    })();
  }, [value.state, value.country]);

  // Areas for selected city
  useEffect(() => {
    if (!value.city || !value.state) { setAreas([]); return; }
    (async () => {
      const { data: c } = await supabase.from("countries").select("id").eq("name", value.country!).maybeSingle();
      const stRes = c ? await supabase.from("states").select("id").eq("country_id", c.id).eq("name", value.state!).maybeSingle() : { data: null } as any;
      const ciRes = stRes.data ? await supabase.from("cities").select("id").eq("state_id", stRes.data.id).eq("name", value.city!).maybeSingle() : { data: null } as any;
      if (!ciRes.data) { setAreas([]); return; }
      const { data: ar } = await supabase.from("areas").select("id,name,pincode").eq("city_id", ciRes.data.id).eq("is_active", true).order("sort_order");
      setAreas((ar || []) as Row[]);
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
          <Select
            value={value.country || ""}
            onValueChange={(v) => onChange({ country: v, state: null, city: null, area: null, pincode: null, dial_code: null })}
          >
            <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Select country" /></SelectTrigger>
            <SelectContent>
              {countryOpts.map((o) => (<SelectItem key={o} value={o}>{o}</SelectItem>))}
            </SelectContent>
          </Select>
        </div>
      )}
      <div className="space-y-1">
        <Label className="text-xs">{labelPrefix}State {required && "*"}</Label>
        <SmartPicker
          fieldName="state"
          options={stateOpts}
          value={value.state || ""}
          onChange={(v) => onChange({ ...value, state: v, city: null, area: null, pincode: null })}
          placeholder={!value.country ? "Select country first" : "Select state"}
          disabled={!value.country}
        />
      </div>
      <div className="space-y-1">
        <Label className="text-xs">{labelPrefix}City {required && "*"}</Label>
        <SmartPicker
          fieldName="city"
          options={cityOpts}
          value={value.city || ""}
          onChange={(v) => onChange({ ...value, city: v, area: null, pincode: null })}
          placeholder={!value.state ? "Select state first" : "Select city"}
          disabled={!value.state}
        />
      </div>
      <div className="space-y-1">
        <Label className="text-xs">{labelPrefix}Area / Locality</Label>
        <SmartPicker
          fieldName="area"
          options={areaOpts}
          value={value.area || ""}
          onChange={(v) => onChange({ ...value, area: v })}
          placeholder={!value.city ? "Select city first" : "Select area"}
          disabled={!value.city}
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
