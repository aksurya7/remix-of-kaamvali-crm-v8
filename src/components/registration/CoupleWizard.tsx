// CoupleWizard — true delegation to the SAME single-step components.
//
// Architecture:
//   Worker A → renders Step{N} component DIRECTLY against main columns.
//   Worker B → renders the SAME Step{N} component, but wrapped with a key-proxy
//              that transparently rewrites field names to partner_* columns.
//   Shared  → fields used at couple level (services, salary, work, address,
//              lead source, availability, pets) live OUTSIDE the proxy.
//
// Result: zero duplicated form code, identical validation, identical dedup
// (phone + aadhaar) for both workers, all production modules reused.

import { useMemo } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import Step1Identity from "@/components/registration/Step1Identity";
import Step2ServiceSalary from "@/components/registration/Step2ServiceSalary";
import Step3Availability from "@/components/registration/Step3Availability";
import Step4MoreDetails from "@/components/registration/Step4MoreDetails";
import Step5Documents from "@/components/registration/Step5Documents";
import ServiceSelector from "@/components/shared/ServiceSelector";
import PrimaryServiceSelector from "@/components/shared/PrimaryServiceSelector";
import WorkTypeHoursSelector from "@/components/shared/WorkTypeHoursSelector";
import SalaryRangeSelector from "@/components/shared/SalaryRangeSelector";
import LeadSourceSelector from "@/components/shared/LeadSourceSelector";
import SmartCombobox from "@/components/SmartCombobox";
import { useSkills } from "@/hooks/useSkills";
import { useServiceCategories } from "@/hooks/useServiceCategories";
import { useState } from "react";
import { ServiceType } from "@/types/maid";

// Couple uses the SAME 5-step labels as single
export const COUPLE_STEPS = ["Identity", "Service & Salary", "Availability", "More Details", "Documents"];

interface Props {
  step: number;
  data: Record<string, any>;
  onChange: (key: string, value: any) => void;
  selectedServices: ServiceType[];
  setSelectedServices: (s: ServiceType[]) => void;
  primaryService: string;
  setPrimaryService: (s: string) => void;
  phoneError?: string;
}

/* ============================================================================
 * KEY-MAP — translates Worker A field name → Worker B (partner_*) column.
 * Anything NOT in this map is shared (writes pass through unchanged).
 * Add a key here to make a field per-worker; remove it to make it shared.
 * ============================================================================ */
const A_TO_B: Record<string, string> = {
  // Identity (Step 1)
  name: "partner_name",
  phone: "partner_phone",
  aadhaar_number: "partner_aadhaar_number",
  age: "partner_age",
  gender: "partner_gender",

  // More Details (Step 4) — personal fields
  alt_phone: "partner_alt_phone",
  email: "partner_email",
  date_of_birth: "partner_date_of_birth",
  religion: "partner_religion",
  community: "partner_community",
  native_place: "partner_native_place",
  marital_status: "partner_marital_status",
  marriage_anniversary: "partner_marriage_anniversary",
  divorce_notes: "partner_divorce_notes",
  caller_notes: "partner_notes",

  // Documents (Step 5)
  aadhaar_front_file: "partner_aadhaar_front_file",
  aadhaar_front_preview: "partner_aadhaar_front_preview",
  aadhaar_back_file: "partner_aadhaar_back_file",
  aadhaar_back_preview: "partner_aadhaar_back_preview",
  maid_photo_file: "partner_photo_file",
  maid_photo_preview: "partner_photo_preview",
  photo_file: "partner_photo_file",
  photo_preview: "partner_photo_preview",
  extra_documents: "partner_extra_documents",
  languages: "partner_languages",
  languages_detailed: "partner_languages_detailed",
  experience_years: "partner_experience_years",
  experience_notes: "partner_experience_notes",
};
const B_TO_A: Record<string, string> = Object.fromEntries(
  Object.entries(A_TO_B).map(([a, b]) => [b, a])
);

/* ============================================================================
 * Worker-B proxy: Step components see "name", but reads/writes go to "partner_name".
 * Shared fields (work_type, salary_*, address_*, services, work_areas, lead_source,
 * available_now, pet_friendly, etc.) pass through untouched.
 * ============================================================================ */
function useWorkerBProxy(data: Record<string, any>, onChange: (k: string, v: any) => void) {
  return useMemo(() => {
    const proxyData = new Proxy(data, {
      get(target, prop: string) {
        const real = A_TO_B[prop];
        if (real !== undefined) return target[real];
        return target[prop];
      },
      has(target, prop: string) {
        const real = A_TO_B[prop];
        if (real !== undefined) return real in target;
        return prop in target;
      },
      ownKeys(target) {
        // Surface partner_* keys as their A-side aliases so spreads work
        const keys = new Set<string>(Reflect.ownKeys(target) as string[]);
        Object.entries(B_TO_A).forEach(([b, a]) => {
          if (b in target) keys.add(a);
        });
        return Array.from(keys);
      },
      getOwnPropertyDescriptor(target, prop: string) {
        const real = A_TO_B[prop];
        if (real !== undefined && real in target) {
          return { configurable: true, enumerable: true, value: target[real], writable: true };
        }
        return Object.getOwnPropertyDescriptor(target, prop);
      },
    }) as Record<string, any>;

    const proxyOnChange = (key: string, value: any) => {
      onChange(A_TO_B[key] ?? key, value);
    };

    return { proxyData, proxyOnChange };
  }, [data, onChange]);
}

/* ============================================================================ */

export default function CoupleWizard(props: Props) {
  const { step } = props;
  return (
    <div className="space-y-3">
      <div className="rounded-md border border-primary/30 bg-primary/5 p-2.5 text-[11px] text-primary">
        👫 Couple Registration — same 5-step flow as Single. Each step uses the SAME modules; Worker A writes to main columns, Worker B writes to partner_* columns.
      </div>

      {step === 0 && <CoupleStep1 {...props} />}
      {step === 1 && <CoupleStep2 {...props} />}
      {step === 2 && <CoupleStep3 {...props} />}
      {step === 3 && <CoupleStep4 {...props} />}
      {step === 4 && <CoupleStep5 {...props} />}
    </div>
  );
}

/* ============================================================================
 * STEP 1 — Identity (Tabs A | B) — both reuse <Step1Identity/>
 * Phone + Aadhaar dedup checks work natively for BOTH workers because
 * Step1Identity reads `data.phone` / `data.aadhaar_number` — the proxy maps
 * those to partner_phone / partner_aadhaar_number for Worker B.
 * ============================================================================ */
function CoupleStep1({ data, onChange, phoneError, selectedServices }: Props) {
  const { proxyData, proxyOnChange } = useWorkerBProxy(data, onChange);
  return (
    <ABTabs aLabel={data.name} bLabel={data.partner_name}>
      <Step1Identity
        data={data}
        onChange={onChange}
        phoneError={phoneError}
        selectedServices={selectedServices}
      />
      <Step1Identity
        data={proxyData}
        onChange={proxyOnChange}
        selectedServices={selectedServices}
      />
    </ABTabs>
  );
}

/* ============================================================================
 * STEP 2 — Reuses <Step2ServiceSalary/> as the SHARED couple form
 * (services + skills_<svc> for Worker A + work_type/hours/salary/lead_source/areas).
 * Then a second <Step2ServiceSalary/> via Worker-B proxy ONLY for skills, hidden
 * shared fields (work_type, salary, etc.) — caller fills them once on the A tab.
 *
 * We wrap with a Tabs strip so caller knows which worker's skills they're editing.
 * Note: skills are stored as `skills_<svc>` (A) and as `partner_skills_detailed[svc]` (B).
 * To keep B isolated to skills only and reuse the SAME Step2 module, we use a
 * dedicated B proxy that maps skills_<svc> → partner_skills_detailed[<svc>].
 * ============================================================================ */
function CoupleStep2(props: Props) {
  const { data, onChange, selectedServices } = props;

  // Worker B skills proxy — maps skills_<svc> ↔ partner_skills_detailed[<svc>]
  const partnerMap = data.partner_skills_detailed || {};
  const bData = useMemo(
    () =>
      new Proxy(data, {
        get(target, prop: string) {
          if (typeof prop === "string" && prop.startsWith("skills_")) {
            const svc = prop.slice("skills_".length);
            return (target.partner_skills_detailed || {})[svc] || [];
          }
          return target[prop];
        },
      }) as Record<string, any>,
    [data]
  );
  const bOnChange = (key: string, value: any) => {
    if (key.startsWith("skills_")) {
      const svc = key.slice("skills_".length);
      onChange("partner_skills_detailed", { ...(data.partner_skills_detailed || {}), [svc]: value });
      return;
    }
    onChange(key, value); // shared writes pass through
  };

  return (
    <div className="space-y-3">
      <ABTabs aLabel={data.name} bLabel={data.partner_name}>
        {/* Worker A — full Step 2 (services + skills + work + salary + lead source + areas) */}
        <Step2ServiceSalary {...props} />
        {/* Worker B — same module; user only edits skills here. Shared fields will simply
            mirror what was set on the A tab (because they read from the same data object). */}
        <Step2ServiceSalary
          data={bData}
          onChange={bOnChange}
          selectedServices={props.selectedServices}
          setSelectedServices={props.setSelectedServices}
          primaryService={props.primaryService}
          setPrimaryService={props.setPrimaryService}
        />
      </ABTabs>
      <p className="text-[11px] italic text-muted-foreground">
        Tip: Services, work type, hours, salary, area & lead source are shared — set them once on Worker A's tab.
      </p>
    </div>
  );
}

/* ============================================================================
 * STEP 3 — Availability (shared at couple level — reuse single component)
 * ============================================================================ */
function CoupleStep3({ data, onChange }: Props) {
  return (
    <div className="space-y-3">
      <p className="text-[11px] italic text-muted-foreground">Availability is shared at couple level.</p>
      <Step3Availability data={data} onChange={onChange} />
    </div>
  );
}

/* ============================================================================
 * STEP 4 — More Details (Tabs A | B) — both reuse <Step4MoreDetails/>
 * Address fields stay shared (the proxy doesn't include address_* keys).
 * ============================================================================ */
function CoupleStep4({ data, onChange }: Props) {
  const { proxyData, proxyOnChange } = useWorkerBProxy(data, onChange);
  return (
    <ABTabs aLabel={data.name} bLabel={data.partner_name}>
      <Step4MoreDetails data={data} onChange={onChange} />
      <Step4MoreDetails data={proxyData} onChange={proxyOnChange} />
    </ABTabs>
  );
}

/* ============================================================================
 * STEP 5 — Documents (Tabs A | B) — both reuse <Step5Documents/>
 * Pet-friendly toggle stays shared (not in the proxy map).
 * ============================================================================ */
function CoupleStep5({ data, onChange }: Props) {
  const { proxyData, proxyOnChange } = useWorkerBProxy(data, onChange);

  // Hide the built-in "Worker B" block inside Step5Documents (it would render twice).
  // We achieve that by passing a synthetic worker_type that is NOT "couple" to the inner component.
  const aDataNoCouple = useMemo(() => ({ ...data, worker_type: "single_female" }), [data]);
  const bDataNoCouple = useMemo(() => {
    const base = new Proxy(proxyData, {
      get(target, prop: string) {
        if (prop === "worker_type") return "single_male";
        return target[prop];
      },
    });
    return base as Record<string, any>;
  }, [proxyData]);

  return (
    <ABTabs aLabel={data.name} bLabel={data.partner_name}>
      <Step5Documents data={aDataNoCouple} onChange={onChange} />
      <Step5Documents data={bDataNoCouple} onChange={proxyOnChange} />
    </ABTabs>
  );
}

/* ============================================================================
 * Per-step validation — same rules as single, applied to both workers + shared.
 * ============================================================================ */
export function coupleStepError(
  step: number,
  data: Record<string, any>,
  selectedServices: ServiceType[]
): string | null {
  const isValidPhone = (p: string) => /^\d{10}$/.test((p || "").replace(/\s/g, ""));
  switch (step) {
    case 0:
      if (!data.name?.trim()) return "Worker A: enter name";
      if (!data.phone) return "Worker A: enter phone";
      if (!isValidPhone(data.phone)) return "Worker A: phone must be 10 digits";
      if (!data.partner_name?.trim()) return "Worker B: enter name";
      if (!data.partner_phone) return "Worker B: enter phone";
      if (!isValidPhone(data.partner_phone)) return "Worker B: phone must be 10 digits";
      return null;
    case 1: {
      if (selectedServices.length === 0) return "Shared: select at least one service";
      if (!data.work_type) return "Shared: select work type";
      if (!data.work_hours) return "Shared: select work hours";
      if (!(data.work_areas?.length > 0)) return "Shared: enter main work area";
      const aMissing = selectedServices.filter((s) => !(data[`skills_${s}`]?.length > 0));
      if (aMissing.length > 0) return "Worker A: pick at least 1 skill per service";
      const partnerMap = data.partner_skills_detailed || {};
      const bMissing = selectedServices.filter((s) => !(partnerMap[s]?.length > 0));
      if (bMissing.length > 0) return "Worker B: pick at least 1 skill per service";
      return null;
    }
    case 2:
    case 3:
    case 4:
      return null;
    default:
      return null;
  }
}

/* ============================================================================
 * ABTabs — colored A/B tab strip used at the top of every step
 * ============================================================================ */
function ABTabs({
  children,
  aLabel,
  bLabel,
}: {
  children: [React.ReactNode, React.ReactNode];
  aLabel?: string;
  bLabel?: string;
}) {
  return (
    <Tabs defaultValue="a" className="w-full">
      <TabsList className="grid w-full grid-cols-2">
        <TabsTrigger
          value="a"
          className="data-[state=active]:bg-pink-500/15 data-[state=active]:text-pink-700 dark:data-[state=active]:text-pink-300"
        >
          👩 Worker A {aLabel ? `· ${aLabel}` : ""}
        </TabsTrigger>
        <TabsTrigger
          value="b"
          className="data-[state=active]:bg-blue-500/15 data-[state=active]:text-blue-700 dark:data-[state=active]:text-blue-300"
        >
          👨 Worker B {bLabel ? `· ${bLabel}` : ""}
        </TabsTrigger>
      </TabsList>
      <TabsContent value="a" className="mt-3">
        {children[0]}
      </TabsContent>
      <TabsContent value="b" className="mt-3">
        {children[1]}
      </TabsContent>
    </Tabs>
  );
}
