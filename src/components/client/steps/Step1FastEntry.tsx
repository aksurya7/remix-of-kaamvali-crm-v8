import { useState, useEffect, useRef } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import SmartSelect from "@/components/SmartSelect";
import ServiceSelector from "@/components/shared/ServiceSelector";
import WorkTypeHoursSelector from "@/components/shared/WorkTypeHoursSelector";
import ClientServiceSkills from "@/components/ClientServiceSkills";
import PrimaryServiceSelector from "@/components/shared/PrimaryServiceSelector";
import { Loader2, CheckCircle2, XCircle } from "lucide-react";

interface Props {
  form: Record<string, any>;
  onChange: (k: string, v: any) => void;
  selectedServices: string[];
  onServicesChange: (s: string[]) => void;
  primaryService: string;
  onPrimaryServiceChange: (s: string) => void;
  disabled: boolean;
}

function PhoneField({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled: boolean }) {
  const [status, setStatus] = useState<"idle" | "checking" | "valid" | "duplicate" | "invalid">("idle");
  const [dupName, setDupName] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    clearTimeout(timer.current);
    if (!value) { setStatus("idle"); return; }
    const clean = value.replace(/\s/g, "");
    if (!/^\d{10}$/.test(clean)) { setStatus("invalid"); return; }
    setStatus("checking");
    timer.current = setTimeout(async () => {
      const { data } = await supabase.from("clients").select("client_name").eq("phone", clean).is("deleted_at", null).limit(1);
      if (data && data.length > 0) {
        setStatus("duplicate");
        setDupName((data[0] as any).client_name);
      } else {
        setStatus("valid");
      }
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
      {status === "duplicate" && (
        <p className="text-xs text-destructive">⚠️ Already exists: {dupName}</p>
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
          workType={form.work_type || "full_time"}
          workHours={form.hours_needed || "8"}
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
        <div className="space-y-1.5">
          <Label>Date of Birth</Label>
          <Input
            type="date"
            value={form.date_of_birth || ""}
            onChange={(e) => onChange("date_of_birth", e.target.value)}
            disabled={disabled}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Marriage Anniversary</Label>
          <Input
            type="date"
            value={form.marriage_anniversary || ""}
            onChange={(e) => onChange("marriage_anniversary", e.target.value)}
            disabled={disabled}
          />
        </div>

      <ServiceSelector
        selected={selectedServices}
        onChange={onServicesChange}
        variant="badges"
        label="Services Needed *"
      />

      {/* Primary Service Selection */}
      {selectedServices.length > 1 && (
        <PrimaryServiceSelector
          services={selectedServices}
          primaryService={primaryService}
          onPrimaryChange={onPrimaryServiceChange}
        />
      )}

      {/* Service → Skills mapping */}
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
