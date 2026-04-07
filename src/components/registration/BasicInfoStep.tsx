import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RELIGIONS } from "@/data/serviceSkills";
import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";

interface BasicInfoStepProps {
  data: Record<string, any>;
  onChange: (key: string, value: any) => void;
  phoneError?: string;
  showAadhaar?: boolean;
}

type ValidationStatus = "idle" | "checking" | "valid" | "duplicate" | "invalid";

function ValidationIcon({ status, message }: { status: ValidationStatus; message?: string }) {
  if (status === "checking") return <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />;
  if (status === "valid") return <CheckCircle2 className="h-4 w-4 text-green-500" />;
  if (status === "duplicate" || status === "invalid") return <XCircle className="h-4 w-4 text-destructive" />;
  return null;
}

export default function BasicInfoStep({ data, onChange, phoneError, showAadhaar = true }: BasicInfoStepProps) {
  const [customReligion, setCustomReligion] = useState("");
  const [phoneStatus, setPhoneStatus] = useState<ValidationStatus>("idle");
  const [phoneDupInfo, setPhoneDupInfo] = useState<{ name: string; id: string } | null>(null);
  const [aadhaarStatus, setAadhaarStatus] = useState<ValidationStatus>("idle");
  const [aadhaarDupInfo, setAadhaarDupInfo] = useState<{ name: string; id: string } | null>(null);
  const [emailStatus, setEmailStatus] = useState<ValidationStatus>("idle");

  const phoneTimer = useRef<ReturnType<typeof setTimeout>>();
  const aadhaarTimer = useRef<ReturnType<typeof setTimeout>>();

  const isValidPhone = (phone: string) => /^\d{10}$/.test(phone.replace(/\s/g, ""));
  const isValidEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  // Debounced phone duplicate check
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

  // Debounced aadhaar duplicate check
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

  useEffect(() => {
    const email = data.email || "";
    if (!email) { setEmailStatus("idle"); return; }
    setEmailStatus(isValidEmail(email) ? "valid" : "invalid");
  }, [data.email]);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {/* Name */}
        <div className="space-y-1.5">
          <Label htmlFor="name">Full Name *</Label>
          <div className="relative">
            <Input id="name" placeholder="Enter full name" value={data.name || ""} onChange={(e) => onChange("name", e.target.value)} />
            {data.name?.trim() && (
              <span className="absolute right-2 top-1/2 -translate-y-1/2">
                <CheckCircle2 className="h-4 w-4 text-green-500" />
              </span>
            )}
          </div>
          {!data.name?.trim() && <p className="text-xs text-muted-foreground">Required</p>}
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
              <p className="text-destructive font-medium">⚠️ Maid already exists: {phoneDupInfo.name}</p>
              <a href={`/maid/${phoneDupInfo.id}`} target="_blank" rel="noreferrer" className="text-primary underline">View Profile →</a>
            </div>
          )}
          {phoneStatus === "invalid" && <p className="text-xs text-destructive">Enter valid 10-digit number</p>}
          {phoneStatus === "valid" && <p className="text-xs text-green-600">✓ Phone number available</p>}
        </div>

        {/* Alt Phone */}
        <div className="space-y-1.5">
          <Label htmlFor="alt_phone">Alt Phone</Label>
          <Input id="alt_phone" type="tel" placeholder="Alternative number" value={data.alt_phone || ""} onChange={(e) => onChange("alt_phone", e.target.value)} />
        </div>

        {/* Email */}
        <div className="space-y-1.5">
          <Label htmlFor="email">Email (Optional)</Label>
          <div className="relative">
            <Input id="email" type="email" placeholder="email@example.com" value={data.email || ""} onChange={(e) => onChange("email", e.target.value)} className={emailStatus === "invalid" ? "border-destructive pr-8" : emailStatus === "valid" ? "border-green-500 pr-8" : "pr-8"} />
            <span className="absolute right-2 top-1/2 -translate-y-1/2">
              <ValidationIcon status={emailStatus} />
            </span>
          </div>
          {emailStatus === "invalid" && <p className="text-xs text-destructive">Invalid email format</p>}
        </div>

        {/* Age */}
        <div className="space-y-1.5">
          <Label htmlFor="age">Age</Label>
          <Input id="age" type="number" placeholder="Age" value={data.age || ""} onChange={(e) => onChange("age", e.target.value)} />
        </div>

        {/* Gender */}
        <div className="space-y-1.5">
          <Label>Gender</Label>
          <Select value={data.gender || ""} onValueChange={(v) => onChange("gender", v)}>
            <SelectTrigger><SelectValue placeholder="Select gender" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="female">Female</SelectItem>
              <SelectItem value="male">Male</SelectItem>
              <SelectItem value="other">Other</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Religion */}
        <div className="space-y-1.5">
          <Label>Religion</Label>
          <Select value={data.religion || ""} onValueChange={(v) => {
            onChange("religion", v);
            if (v !== "Other") setCustomReligion("");
          }}>
            <SelectTrigger><SelectValue placeholder="Select religion" /></SelectTrigger>
            <SelectContent>
              {RELIGIONS.map((r) => (
                <SelectItem key={r} value={r}>{r}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {data.religion === "Other" && (
            <div className="flex gap-2 mt-1">
              <Input placeholder="Type religion..." value={customReligion} onChange={(e) => setCustomReligion(e.target.value)} className="text-xs h-8" />
              {customReligion.trim() && (
                <button
                  type="button"
                  className="text-xs text-primary font-medium whitespace-nowrap"
                  onClick={() => { onChange("religion", customReligion.trim()); setCustomReligion(""); }}
                >
                  + Add
                </button>
              )}
            </div>
          )}
        </div>

        {/* Aadhaar */}
        {showAadhaar && (
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="aadhaar">Aadhaar Number (Optional)</Label>
            <div className="relative">
              <Input
                id="aadhaar"
                placeholder="12-digit Aadhaar number"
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
                <p className="text-destructive font-medium">⚠️ Maid already exists: {aadhaarDupInfo.name}</p>
                <a href={`/maid/${aadhaarDupInfo.id}`} target="_blank" rel="noreferrer" className="text-primary underline">View Profile →</a>
              </div>
            )}
            {aadhaarStatus === "valid" && <p className="text-xs text-green-600">✓ Aadhaar number available</p>}
          </div>
        )}
      </div>
    </div>
  );
}
