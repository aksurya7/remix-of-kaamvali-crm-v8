import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import CommunitySelect from "@/components/shared/CommunitySelect";
import DOBAgeInput from "@/components/shared/DOBAgeInput";
import MaritalStatusSelector from "@/components/shared/MaritalStatusSelector";
import SalaryRangeSelector from "@/components/shared/SalaryRangeSelector";
import LeadSourceSelector from "@/components/shared/LeadSourceSelector";
import ServiceQuickFilter from "@/components/shared/ServiceQuickFilter";
import SmartCombobox from "@/components/SmartCombobox";
import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { CheckCircle2, XCircle, Loader2, ChevronDown, ChevronRight } from "lucide-react";
import { useGenders, useReligions } from "@/hooks/useGlobalData";

interface BasicInfoStepProps {
  data: Record<string, any>;
  onChange: (key: string, value: any) => void;
  phoneError?: string;
  showAadhaar?: boolean;
}

type ValidationStatus = "idle" | "checking" | "valid" | "duplicate" | "invalid";

function ValidationIcon({ status }: { status: ValidationStatus }) {
  if (status === "checking") return <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />;
  if (status === "valid") return <CheckCircle2 className="h-4 w-4 text-green-500" />;
  if (status === "duplicate" || status === "invalid") return <XCircle className="h-4 w-4 text-destructive" />;
  return null;
}

export default function BasicInfoStep({ data, onChange, phoneError, showAadhaar = true }: BasicInfoStepProps) {
  const [phoneStatus, setPhoneStatus] = useState<ValidationStatus>("idle");
  const [phoneDupInfo, setPhoneDupInfo] = useState<{ name: string; id: string } | null>(null);
  const [aadhaarStatus, setAadhaarStatus] = useState<ValidationStatus>("idle");
  const [aadhaarDupInfo, setAadhaarDupInfo] = useState<{ name: string; id: string } | null>(null);
  const [secondaryOpen, setSecondaryOpen] = useState(false);
  const { genders } = useGenders();
  const { religions } = useReligions();

  const phoneTimer = useRef<ReturnType<typeof setTimeout>>();
  const aadhaarTimer = useRef<ReturnType<typeof setTimeout>>();

  const isValidPhone = (phone: string) => /^\d{10}$/.test(phone.replace(/\s/g, ""));

  const checkPhoneDuplicate = useCallback(async (phone: string) => {
    const clean = phone.replace(/\s/g, "");
    if (!isValidPhone(clean)) {
      setPhoneStatus(clean.length > 0 ? "invalid" : "idle");
      setPhoneDupInfo(null);
      return;
    }
    setPhoneStatus("checking");
    try {
      const { data: dups } = await supabase.from("maids").select("id, name").eq("phone", clean).is("deleted_at", null).limit(1);
      if (dups && dups.length > 0) {
        setPhoneStatus("duplicate");
        setPhoneDupInfo({ name: (dups[0] as any).name, id: (dups[0] as any).id });
      } else {
        setPhoneStatus("valid");
        setPhoneDupInfo(null);
      }
    } catch {
      setPhoneStatus("valid");
      setPhoneDupInfo(null);
    }
  }, []);

  const checkAadhaarDuplicate = useCallback(async (aadhaar: string) => {
    if (aadhaar.length !== 12) {
      setAadhaarStatus(aadhaar.length > 0 ? "invalid" : "idle");
      setAadhaarDupInfo(null);
      return;
    }
    setAadhaarStatus("checking");
    try {
      const { data: dups } = await supabase.from("maids").select("id, name").eq("aadhaar_number", aadhaar).is("deleted_at", null).limit(1);
      if (dups && dups.length > 0) {
        setAadhaarStatus("duplicate");
        setAadhaarDupInfo({ name: (dups[0] as any).name, id: (dups[0] as any).id });
      } else {
        setAadhaarStatus("valid");
        setAadhaarDupInfo(null);
      }
    } catch {
      setAadhaarStatus("valid");
      setAadhaarDupInfo(null);
    }
  }, []);

  useEffect(() => {
    clearTimeout(phoneTimer.current);
    const phone = data.phone || "";
    if (!phone) { setPhoneStatus("idle"); return; }
    phoneTimer.current = setTimeout(() => checkPhoneDuplicate(phone), 500);
    return () => clearTimeout(phoneTimer.current);
  }, [data.phone, checkPhoneDuplicate]);

  useEffect(() => {
    clearTimeout(aadhaarTimer.current);
    const aadhaar = data.aadhaar_number || "";
    if (!aadhaar) { setAadhaarStatus("idle"); return; }
    aadhaarTimer.current = setTimeout(() => checkAadhaarDuplicate(aadhaar), 500);
    return () => clearTimeout(aadhaarTimer.current);
  }, [data.aadhaar_number, checkAadhaarDuplicate]);

  const workAreas: string[] = data.work_areas || [];
  const toggleArea = (area: string) => {
    const updated = workAreas.includes(area) ? workAreas.filter((a) => a !== area) : [...workAreas, area];
    onChange("work_areas", updated);
  };

  return (
    <div className="space-y-4">
      {/* ===== TOP: Caller-first essentials ===== */}
      <div className="space-y-3 rounded-lg border-2 border-primary/20 bg-primary/5 p-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">Quick Capture (caller priority)</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {/* Name */}
          <div className="space-y-1.5">
            <Label htmlFor="name">Full Name *</Label>
            <div className="relative">
              <Input id="name" placeholder="Enter full name" value={data.name || ""} onChange={(e) => onChange("name", e.target.value)} autoFocus />
              {data.name?.trim() && (
                <span className="absolute right-2 top-1/2 -translate-y-1/2">
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                </span>
              )}
            </div>
          </div>

          {/* Phone */}
          <div className="space-y-1.5">
            <Label htmlFor="phone">Phone Number *</Label>
            <div className="relative">
              <Input
                id="phone"
                type="tel"
                placeholder="10-digit number"
                value={data.phone || ""}
                onChange={(e) => onChange("phone", e.target.value)}
                className={phoneStatus === "duplicate" || phoneStatus === "invalid" || phoneError ? "border-destructive pr-8" : phoneStatus === "valid" ? "border-green-500 pr-8" : "pr-8"}
              />
              <span className="absolute right-2 top-1/2 -translate-y-1/2">
                <ValidationIcon status={phoneStatus} />
              </span>
            </div>
            {phoneError && <p className="text-xs text-destructive">{phoneError}</p>}
            {phoneStatus === "duplicate" && phoneDupInfo && (
              <div className="rounded-md border border-destructive/50 bg-destructive/5 p-2 text-xs">
                <p className="text-destructive font-medium">⚠️ Already exists: {phoneDupInfo.name}</p>
                <a href={`/maid/${phoneDupInfo.id}`} target="_blank" rel="noreferrer" className="text-primary underline">View Profile →</a>
              </div>
            )}
            {phoneStatus === "invalid" && <p className="text-xs text-destructive">Enter valid 10-digit number</p>}
          </div>

          {/* Aadhaar */}
          {showAadhaar && (
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="aadhaar">Aadhaar Number</Label>
              <div className="relative">
                <Input
                  id="aadhaar"
                  placeholder="12-digit Aadhaar (optional)"
                  value={data.aadhaar_number || ""}
                  onChange={(e) => onChange("aadhaar_number", e.target.value.replace(/\D/g, "").slice(0, 12))}
                  className={aadhaarStatus === "duplicate" || aadhaarStatus === "invalid" ? "border-destructive pr-8" : aadhaarStatus === "valid" ? "border-green-500 pr-8" : "pr-8"}
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2">
                  <ValidationIcon status={aadhaarStatus} />
                </span>
              </div>
              {aadhaarStatus === "invalid" && <p className="text-xs text-destructive">Must be exactly 12 digits</p>}
              {aadhaarStatus === "duplicate" && aadhaarDupInfo && (
                <div className="rounded-md border border-destructive/50 bg-destructive/5 p-2 text-xs">
                  <p className="text-destructive font-medium">⚠️ Already exists: {aadhaarDupInfo.name}</p>
                  <a href={`/maid/${aadhaarDupInfo.id}`} target="_blank" rel="noreferrer" className="text-primary underline">View Profile →</a>
                </div>
              )}
            </div>
          )}

          {/* Service / Skills quick chip */}
          <div className="space-y-1.5 sm:col-span-2">
            <Label className="text-xs">Service Needed *</Label>
            <ServiceQuickFilter
              selected={data.services_quick || []}
              onChange={(svcs) => onChange("services_quick", svcs)}
            />
            <p className="text-[10px] text-muted-foreground">Pick what she can do — full skill detail comes in next steps.</p>
          </div>

          {/* Preferred work type */}
          <div className="space-y-1.5">
            <Label className="text-xs">Preferred Work Type</Label>
            <Select value={data.work_type || ""} onValueChange={(v) => onChange("work_type", v)}>
              <SelectTrigger><SelectValue placeholder="Select work type" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="full_time">Full Time</SelectItem>
                <SelectItem value="part_time">Part Time</SelectItem>
                <SelectItem value="live_in">Live In</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Work hours */}
          <div className="space-y-1.5">
            <Label className="text-xs">Work Hours</Label>
            <Select value={data.work_hours || ""} onValueChange={(v) => onChange("work_hours", v)}>
              <SelectTrigger><SelectValue placeholder="Select hours" /></SelectTrigger>
              <SelectContent>
                {["1","2","3","4","5","6","7","8","10","12","24"].map((h) => (
                  <SelectItem key={h} value={h}>{h === "24" ? "24 Hrs (Live-in)" : `${h} Hrs`}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Salary range */}
          <div className="sm:col-span-2">
            <SalaryRangeSelector
              workType={data.work_type || "full_time"}
              min={data.salary_min}
              max={data.salary_max}
              onChange={(min, max) => {
                onChange("salary_min", min);
                onChange("salary_max", max);
                if (max != null) onChange("salary_expectation", max);
              }}
            />
          </div>

          {/* Main work area */}
          <div className="space-y-1.5 sm:col-span-2">
            <Label className="text-xs">Main Work Area *</Label>
            <SmartCombobox
              fieldName="location"
              selected={workAreas}
              onToggle={toggleArea}
              placeholder="Search or type area she wants to work in…"
              allowCustom
            />
          </div>

          {/* Lead Source — caller-first ONE place */}
          <div className="sm:col-span-2">
            <LeadSourceSelector
              category="maid"
              value={data.lead_source}
              detail={data.lead_source_detail}
              onChange={(patch) => {
                Object.entries(patch).forEach(([k, v]) => onChange(k, v));
              }}
            />
          </div>
        </div>
      </div>

      {/* ===== SECONDARY: collapsible (DOB / gender / religion / etc.) ===== */}
      <Collapsible open={secondaryOpen} onOpenChange={setSecondaryOpen}>
        <CollapsibleTrigger asChild>
          <Button variant="outline" size="sm" className="w-full justify-between">
            <span className="text-xs font-semibold">More details (optional — DOB, gender, religion, marital status…)</span>
            {secondaryOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="mt-3 space-y-3 rounded-lg border border-border bg-muted/20 p-3">
          <div className="grid gap-3 sm:grid-cols-2">
            {/* Alt phone */}
            <div className="space-y-1.5">
              <Label htmlFor="alt_phone" className="text-xs">Alt Phone</Label>
              <Input id="alt_phone" type="tel" placeholder="Alternative number" value={data.alt_phone || ""} onChange={(e) => onChange("alt_phone", e.target.value)} />
            </div>

            {/* Email */}
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-xs">Email</Label>
              <Input id="email" type="email" placeholder="email@example.com" value={data.email || ""} onChange={(e) => onChange("email", e.target.value)} />
            </div>

            {/* DOB + Age */}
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

            {/* Gender */}
            <div className="space-y-1.5">
              <Label className="text-xs">Gender</Label>
              <Select value={data.gender || ""} onValueChange={(v) => onChange("gender", v)}>
                <SelectTrigger><SelectValue placeholder="Select gender" /></SelectTrigger>
                <SelectContent>
                  {genders.map((g) => (
                    <SelectItem key={g.id} value={g.name.toLowerCase()}>{g.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Religion */}
            <div className="space-y-1.5">
              <Label className="text-xs">Religion</Label>
              <Select value={data.religion || ""} onValueChange={(v) => onChange("religion", v)}>
                <SelectTrigger><SelectValue placeholder="Select religion" /></SelectTrigger>
                <SelectContent>
                  {religions.map((r) => (
                    <SelectItem key={r.id} value={r.name}>{r.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Community */}
            <div className="space-y-1.5">
              <Label className="text-xs">Community</Label>
              <CommunitySelect religion={data.religion || ""} value={data.community || ""} onChange={(v) => onChange("community", v)} />
            </div>

            {/* Marital status */}
            <div className="sm:col-span-2">
              <MaritalStatusSelector
                status={data.marital_status}
                anniversary={data.marriage_anniversary}
                divorceNotes={data.divorce_notes}
                onChange={(patch) => {
                  Object.entries(patch).forEach(([k, v]) => onChange(k, v));
                }}
              />
            </div>

            {/* Notes */}
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="caller_notes" className="text-xs">Caller Notes</Label>
              <Textarea id="caller_notes" placeholder="Any quick notes about this maid…" value={data.caller_notes || ""} onChange={(e) => onChange("caller_notes", e.target.value)} rows={2} />
            </div>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
