import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import CommunitySelect from "@/components/shared/CommunitySelect";
import DOBAgeInput from "@/components/shared/DOBAgeInput";
import MaritalStatusSelector from "@/components/shared/MaritalStatusSelector";
import SmartCombobox from "@/components/SmartCombobox";
import AddressBlock, { composeAddress } from "@/components/shared/AddressBlock";
import { useGenders, useReligions } from "@/hooks/useGlobalData";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronRight } from "lucide-react";
import { useState } from "react";

interface Props {
  data: Record<string, any>;
  onChange: (key: string, value: any) => void;
}

export default function Step4MoreDetails({ data, onChange }: Props) {
  const { genders } = useGenders();
  const { religions } = useReligions();
  const [addressOpen, setAddressOpen] = useState(false);

  return (
    <div className="space-y-3">
      <p className="text-[11px] text-muted-foreground italic">All fields optional — skip what you don't know.</p>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label className="text-xs">Alt Phone</Label>
          <Input type="tel" placeholder="Alternative number" value={data.alt_phone || ""} onChange={(e) => onChange("alt_phone", e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Email</Label>
          <Input type="email" placeholder="email@example.com" value={data.email || ""} onChange={(e) => onChange("email", e.target.value)} />
        </div>

        <div className="sm:col-span-2">
          <DOBAgeInput
            dob={data.date_of_birth}
            age={data.age}
            onChange={(patch) => {
              if ("date_of_birth" in patch) onChange("date_of_birth", patch.date_of_birth);
              if ("age" in patch) onChange("age", patch.age);
            }}
          />
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs">Gender</Label>
          <Select value={data.gender || ""} onValueChange={(v) => onChange("gender", v)}>
            <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
            <SelectContent>
              {genders.map((g) => <SelectItem key={g.id} value={g.name.toLowerCase()}>{g.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Religion</Label>
          <Select value={data.religion || ""} onValueChange={(v) => onChange("religion", v)}>
            <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
            <SelectContent>
              {religions.map((r) => <SelectItem key={r.id} value={r.name}>{r.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs">Community</Label>
          <CommunitySelect religion={data.religion || ""} value={data.community || ""} onChange={(v) => onChange("community", v)} />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Native Place</Label>
          <SmartCombobox
            fieldName="native_place"
            selected={data.native_place ? [data.native_place] : []}
            onToggle={(p) => onChange("native_place", data.native_place === p ? "" : p)}
            placeholder="Native place…"
            allowCustom
          />
        </div>

        <div className="sm:col-span-2">
          <MaritalStatusSelector
            status={data.marital_status}
            anniversary={data.marriage_anniversary}
            divorceNotes={data.divorce_notes}
            onChange={(patch) => Object.entries(patch).forEach(([k, v]) => onChange(k, v))}
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label className="text-xs">Notes</Label>
          <Textarea placeholder="Any quick notes…" value={data.caller_notes || ""} onChange={(e) => onChange("caller_notes", e.target.value)} rows={2} />
        </div>
      </div>

      {/* Address — collapsible to keep step compact */}
      <Collapsible open={addressOpen} onOpenChange={setAddressOpen}>
        <CollapsibleTrigger asChild>
          <Button variant="outline" size="sm" className="w-full justify-between">
            <span className="text-xs font-semibold">Current Residence (optional structured address)</span>
            {addressOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="mt-3 rounded-lg border border-border bg-muted/20 p-3">
          <AddressBlock data={data} onChange={onChange} legacyField="current_address" />
          {composeAddress(data) && <p className="mt-2 text-[11px] italic text-muted-foreground">📌 {composeAddress(data)}</p>}
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
