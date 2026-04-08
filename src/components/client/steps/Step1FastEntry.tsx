import { useState, useEffect, useRef } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import SmartSelect from "@/components/SmartSelect";
import ServiceSelector from "@/components/shared/ServiceSelector";
import WorkTypeHoursSelector from "@/components/shared/WorkTypeHoursSelector";
import ClientServiceSkills from "@/components/ClientServiceSkills";
import PrimaryServiceSelector from "@/components/shared/PrimaryServiceSelector";
import { Loader2, CheckCircle2, XCircle, ExternalLink } from "lucide-react";

interface Props {
  form: Record<string, any>;
  onChange: (k: string, v: any) => void;
  selectedServices: string[];
  onServicesChange: (s: string[]) => void;
  primaryService: string;
  onPrimaryServiceChange: (s: string) => void;
  disabled: boolean;
}

interface DupMatch {
  id: string;
  name: string;
  type: "client" | "maid";
}

function PhoneField({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled: boolean }) {
  const [status, setStatus] = useState<"idle" | "checking" | "valid" | "duplicate" | "invalid">("idle");
  const [matches, setMatches] = useState<DupMatch[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    clearTimeout(timer.current);
    if (!value) { setStatus("idle"); setMatches([]); return; }
    const clean = value.replace(/\s/g, "");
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
  }, [value]);

  return (
    <div className="space-y-1.5">
      <Label>Phone *</Label>
      <div className="relative">
        <Input
          type="tel"
          placeholder="10-digit phone"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          className={
            status === "duplicate" || status === "invalid"
              ? "border-destructive pr-8"
              : status === "valid"
              ? "border-green-500 pr-8"
              : "pr-8"
          }
        />
        <span className="absolute right-2 top-1/2 -translate-y-1/2">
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

export default function Step1FastEntry({ form, onChange, selectedServices, onServicesChange, primaryService, onPrimaryServiceChange, disabled }: Props) {
  const [skills, setSkills] = useState<Record<string, string[]>>({});

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-lg">📋</span>
        <h3 className="text-sm font-semibold text-foreground">Quick Entry — Capture essentials during call</h3>
      </div>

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
        <PhoneField value={form.phone || ""} onChange={(v) => onChange("phone", v)} disabled={disabled} />
        <div className="space-y-1.5">
          <Label>Location *</Label>
          <SmartSelect
            fieldName="location"
            value={form.location || ""}
            onChange={(v) => onChange("location", v)}
            placeholder="Select area"
          />
        </div>
        <WorkTypeHoursSelector
          workType={form.work_type || ""}
          workHours={form.hours_needed || ""}
          onWorkTypeChange={(v) => onChange("work_type", v)}
          onWorkHoursChange={(v) => onChange("hours_needed", v)}
          showTimePicker={false}
        />
        <div className="space-y-1.5">
          <Label>Budget Min (₹)</Label>
          <Input
            type="number"
            placeholder="e.g. 10000"
            value={form.budget_min || ""}
            onChange={(e) => onChange("budget_min", e.target.value)}
            disabled={disabled}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Budget Max (₹)</Label>
          <Input
            type="number"
            placeholder="e.g. 15000"
            value={form.budget_max || ""}
            onChange={(e) => onChange("budget_max", e.target.value)}
            disabled={disabled}
          />
        </div>
      </div>

      <ServiceSelector
        selected={selectedServices}
        onChange={onServicesChange}
        variant="badges"
        label="Services Needed *"
      />

      {selectedServices.length > 1 && (
        <PrimaryServiceSelector
          services={selectedServices}
          primaryService={primaryService}
          onPrimaryChange={onPrimaryServiceChange}
        />
      )}

      {selectedServices.length > 0 && (
        <ClientServiceSkills
          selectedServices={selectedServices}
          skills={skills}
          onSkillsChange={setSkills}
        />
      )}

      {disabled && (
        <div className="rounded-md bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 p-3 text-center">
          <p className="text-sm text-green-700 dark:text-green-300 font-medium">✅ Client saved! Click Next to continue.</p>
        </div>
      )}
    </div>
  );
}
