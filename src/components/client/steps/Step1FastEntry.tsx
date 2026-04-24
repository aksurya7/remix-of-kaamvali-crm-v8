import { useState, useEffect, useRef } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, CheckCircle2, XCircle, ExternalLink } from "lucide-react";
import PhoneWithCountry from "@/components/shared/PhoneWithCountry";

interface Props {
  form: Record<string, any>;
  onChange: (k: string, v: any) => void;
  disabled: boolean;
  onPhoneStatusChange?: (status: "idle" | "checking" | "valid" | "duplicate" | "invalid") => void;
}

interface DupMatch { id: string; name: string; type: "client" | "maid" }

function PhoneBlock({ form, onChange, disabled, onPhoneStatusChange }: Props) {
  const [status, setStatus] = useState<"idle" | "checking" | "valid" | "duplicate" | "invalid">("idle");
  const [matches, setMatches] = useState<DupMatch[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const phone = form.phone || "";
  const dialCode = form.dial_code || "+91";

  useEffect(() => { onPhoneStatusChange?.(status); }, [status, onPhoneStatusChange]);

  useEffect(() => {
    clearTimeout(timer.current);
    if (!phone) { setStatus("idle"); setMatches([]); return; }
    const clean = phone.replace(/\s/g, "");
    if (!/^\d{10}$/.test(clean)) { setStatus("invalid"); setMatches([]); return; }
    setStatus("checking");
    timer.current = setTimeout(async () => {
      const [clientRes, maidRes] = await Promise.all([
        supabase.from("clients").select("id, client_name").eq("phone", clean).is("deleted_at", null).limit(3),
        supabase.from("maids").select("id, name").eq("phone", clean).is("deleted_at", null).limit(3),
      ]);
      const found: DupMatch[] = [];
      clientRes.data?.forEach((c: any) => found.push({ id: c.id, name: c.client_name, type: "client" }));
      maidRes.data?.forEach((m: any) => found.push({ id: m.id, name: m.name, type: "maid" }));
      setMatches(found);
      setStatus(found.length > 0 ? "duplicate" : "valid");
    }, 400);
    return () => clearTimeout(timer.current);
  }, [phone]);

  return (
    <div className="space-y-1.5">
      <Label>Phone *</Label>
      <div className="relative">
        <PhoneWithCountry
          dialCode={dialCode}
          phone={phone}
          disabled={disabled}
          onChange={({ dial_code, phone }) => {
            onChange("dial_code", dial_code);
            onChange("phone", phone);
          }}
        />
        <span className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none">
          {status === "checking" && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
          {status === "valid" && <CheckCircle2 className="h-4 w-4 text-green-500" />}
          {(status === "duplicate" || status === "invalid") && <XCircle className="h-4 w-4 text-destructive" />}
        </span>
      </div>
      {status === "invalid" && <p className="text-xs text-destructive">Enter valid 10-digit number</p>}
      {status === "valid" && <p className="text-xs text-green-600">✓ Phone available</p>}
      {status === "duplicate" && matches.length > 0 && (
        <div className="rounded-md border border-destructive/50 bg-destructive/5 p-2 space-y-1">
          <p className="text-xs text-destructive font-medium">⚠️ Phone already exists:</p>
          {matches.map((m) => (
            <a
              key={`${m.type}-${m.id}`}
              href={m.type === "maid" ? `/maid/${m.id}` : `/clients`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1 text-xs text-primary hover:underline"
            >
              <ExternalLink className="h-3 w-3" />
              {m.type === "client" ? "👤 Client" : "🧹 Maid"}: {m.name}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Step1FastEntry({ form, onChange, disabled, onPhoneStatusChange }: Props) {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Client Name *</Label>
          <Input
            placeholder="Enter name"
            value={form.client_name || ""}
            onChange={(e) => onChange("client_name", e.target.value)}
            disabled={disabled}
            autoFocus
          />
        </div>
        <PhoneBlock form={form} onChange={onChange} disabled={disabled} onPhoneStatusChange={onPhoneStatusChange} />
      </div>

      {disabled && (
        <div className="rounded-md bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 p-3 text-center">
          <p className="text-sm text-green-700 dark:text-green-300 font-medium">✅ Client saved! Click Next to add requirements.</p>
        </div>
      )}
    </div>
  );
}
