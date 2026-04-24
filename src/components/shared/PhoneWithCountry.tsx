import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface Country { id: string; name: string; iso_code: string; dial_code: string }

interface Props {
  dialCode: string | null | undefined;
  phone: string;
  onChange: (next: { dial_code: string; phone: string }) => void;
  disabled?: boolean;
  className?: string;
  /** Inputs render as a connected group */
}

/**
 * Country dial-code prefix + phone number, side-by-side.
 * Default country = India (+91). Saves dial_code separately so the cleaned
 * phone string remains a 10-digit national number (consistent with existing schema).
 */
export default function PhoneWithCountry({ dialCode, phone, onChange, disabled, className }: Props) {
  const [countries, setCountries] = useState<Country[]>([]);

  useEffect(() => {
    supabase.from("countries").select("id,name,iso_code,dial_code").eq("is_active", true).order("sort_order")
      .then(({ data }) => {
        const list = (data || []) as Country[];
        setCountries(list);
        if (!dialCode && list.length) {
          const india = list.find((c) => c.iso_code === "IN") || list[0];
          onChange({ dial_code: india.dial_code, phone });
        }
      });
  }, []);

  const current = countries.find((c) => c.dial_code === dialCode);

  return (
    <div className={`flex gap-1 ${className || ""}`}>
      <Select
        value={dialCode || ""}
        disabled={disabled}
        onValueChange={(v) => onChange({ dial_code: v, phone })}
      >
        <SelectTrigger className="h-9 w-[110px] text-xs shrink-0">
          <SelectValue>
            {current ? `${current.iso_code} ${current.dial_code}` : "+91"}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {countries.map((c) => (
            <SelectItem key={c.id} value={c.dial_code}>{c.iso_code} {c.dial_code} — {c.name}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Input
        type="tel"
        placeholder="10-digit phone"
        inputMode="numeric"
        maxLength={15}
        value={phone}
        disabled={disabled}
        onChange={(e) => onChange({ dial_code: dialCode || "+91", phone: e.target.value })}
        className="h-9"
      />
    </div>
  );
}
