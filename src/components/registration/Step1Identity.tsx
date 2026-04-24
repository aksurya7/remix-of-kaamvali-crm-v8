import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";
import WorkerTypeBlock from "./WorkerTypeBlock";
import { ServiceType } from "@/types/maid";

interface Props {
  data: Record<string, any>;
  onChange: (key: string, value: any) => void;
  phoneError?: string;
  selectedServices?: ServiceType[];
}

type Status = "idle" | "checking" | "valid" | "duplicate" | "invalid";

function Icon({ status }: { status: Status }) {
  if (status === "checking") return <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />;
  if (status === "valid") return <CheckCircle2 className="h-4 w-4 text-green-500" />;
  if (status === "duplicate" || status === "invalid") return <XCircle className="h-4 w-4 text-destructive" />;
  return null;
}

export default function Step1Identity({ data, onChange, phoneError, selectedServices = [] }: Props) {
  const [phoneStatus, setPhoneStatus] = useState<Status>("idle");
  const [phoneDup, setPhoneDup] = useState<{ name: string; id: string; type: "maid" | "client" } | null>(null);
  const [aadhaarStatus, setAadhaarStatus] = useState<Status>("idle");
  const [aadhaarDup, setAadhaarDup] = useState<{ name: string; id: string } | null>(null);

  const phoneTimer = useRef<ReturnType<typeof setTimeout>>();
  const aadhaarTimer = useRef<ReturnType<typeof setTimeout>>();
  const isValidPhone = (p: string) => /^\d{10}$/.test(p.replace(/\s/g, ""));

  const checkPhone = useCallback(async (phone: string) => {
    const clean = phone.replace(/\s/g, "");
    if (!isValidPhone(clean)) {
      setPhoneStatus(clean.length > 0 ? "invalid" : "idle"); setPhoneDup(null); return;
    }
    setPhoneStatus("checking");
    // Cross-table check: maids + clients
    const [maidRes, clientRes] = await Promise.all([
      supabase.from("maids").select("id, name").eq("phone", clean).is("deleted_at", null).limit(1),
      supabase.from("clients").select("id, client_name").eq("phone", clean).is("deleted_at", null).limit(1),
    ]);
    if (maidRes.data && maidRes.data.length > 0) {
      setPhoneStatus("duplicate"); setPhoneDup({ name: (maidRes.data[0] as any).name, id: (maidRes.data[0] as any).id, type: "maid" });
    } else if (clientRes.data && clientRes.data.length > 0) {
      setPhoneStatus("duplicate"); setPhoneDup({ name: (clientRes.data[0] as any).client_name, id: (clientRes.data[0] as any).id, type: "client" });
    } else {
      setPhoneStatus("valid"); setPhoneDup(null);
    }
  }, []);

  const checkAadhaar = useCallback(async (a: string) => {
    if (a.length !== 12) { setAadhaarStatus(a.length > 0 ? "invalid" : "idle"); setAadhaarDup(null); return; }
    setAadhaarStatus("checking");
    // Aadhaar can clash with primary OR partner aadhaar of any maid
    const { data: dups } = await supabase.from("maids").select("id, name")
      .or(`aadhaar_number.eq.${a},partner_aadhaar_number.eq.${a}`)
      .is("deleted_at", null).limit(1);
    if (dups && dups.length > 0) { setAadhaarStatus("duplicate"); setAadhaarDup({ name: (dups[0] as any).name, id: (dups[0] as any).id }); }
    else { setAadhaarStatus("valid"); setAadhaarDup(null); }
  }, []);

  useEffect(() => {
    clearTimeout(phoneTimer.current);
    if (!data.phone) { setPhoneStatus("idle"); return; }
    phoneTimer.current = setTimeout(() => checkPhone(data.phone), 500);
    return () => clearTimeout(phoneTimer.current);
  }, [data.phone, checkPhone]);

  useEffect(() => {
    clearTimeout(aadhaarTimer.current);
    if (!data.aadhaar_number) { setAadhaarStatus("idle"); return; }
    aadhaarTimer.current = setTimeout(() => checkAadhaar(data.aadhaar_number), 500);
    return () => clearTimeout(aadhaarTimer.current);
  }, [data.aadhaar_number, checkAadhaar]);

  const isCouple = (data.worker_type || "single_female") === "couple";

  return (
    <div className="space-y-3">
      <div className="rounded-lg border-2 border-primary/20 bg-primary/5 p-3">
        {!isCouple && (
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-primary">
            Identity — start here
          </p>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="name" className="text-xs">Full Name *</Label>
            <div className="relative">
              <Input id="name" placeholder="Enter full name" value={data.name || ""} onChange={(e) => onChange("name", e.target.value)} autoFocus />
              {data.name?.trim() && <span className="absolute right-2 top-1/2 -translate-y-1/2"><CheckCircle2 className="h-4 w-4 text-green-500" /></span>}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="phone" className="text-xs">Phone Number *</Label>
            <div className="relative">
              <Input id="phone" type="tel" placeholder="10 digits" value={data.phone || ""} onChange={(e) => onChange("phone", e.target.value)}
                className={phoneStatus === "duplicate" || phoneStatus === "invalid" || phoneError ? "border-destructive pr-8" : phoneStatus === "valid" ? "border-green-500 pr-8" : "pr-8"} />
              <span className="absolute right-2 top-1/2 -translate-y-1/2"><Icon status={phoneStatus} /></span>
            </div>
            {phoneError && <p className="text-xs text-destructive">{phoneError}</p>}
            {phoneStatus === "duplicate" && phoneDup && (
              <div className="rounded-md border border-destructive/50 bg-destructive/5 p-2 text-xs">
                <p className="font-medium text-destructive">⚠️ Phone already used by {phoneDup.type === "maid" ? "🧹 Maid" : "👤 Client"}: {phoneDup.name}</p>
                <a href={phoneDup.type === "maid" ? `/maid/${phoneDup.id}` : `/clients`} target="_blank" rel="noreferrer" className="text-primary underline">View Profile →</a>
              </div>
            )}
            {phoneStatus === "invalid" && <p className="text-xs text-destructive">Enter valid 10-digit number</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="aadhaar" className="text-xs">Aadhaar Number</Label>
            <div className="relative">
              <Input id="aadhaar" placeholder="12 digits (optional)" value={data.aadhaar_number || ""}
                onChange={(e) => onChange("aadhaar_number", e.target.value.replace(/\D/g, "").slice(0, 12))}
                className={aadhaarStatus === "duplicate" || aadhaarStatus === "invalid" ? "border-destructive pr-8" : aadhaarStatus === "valid" ? "border-green-500 pr-8" : "pr-8"} />
              <span className="absolute right-2 top-1/2 -translate-y-1/2"><Icon status={aadhaarStatus} /></span>
            </div>
            {aadhaarStatus === "invalid" && <p className="text-xs text-destructive">Must be 12 digits</p>}
            {aadhaarStatus === "duplicate" && aadhaarDup && (
              <div className="rounded-md border border-destructive/50 bg-destructive/5 p-2 text-xs">
                <p className="font-medium text-destructive">⚠️ Already exists: {aadhaarDup.name}</p>
                <a href={`/maid/${aadhaarDup.id}`} target="_blank" rel="noreferrer" className="text-primary underline">View Profile →</a>
              </div>
            )}
          </div>
        </div>
      </div>

      <WorkerTypeBlock data={data} onChange={onChange} selectedServices={selectedServices} />

      <p className="text-[11px] text-muted-foreground">Worker type replaces gender. Partner skills appear after Step 2 services.</p>
    </div>
  );
}
