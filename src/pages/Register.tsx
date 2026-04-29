import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import StepIndicator from "@/components/registration/StepIndicator";
import Step1Identity from "@/components/registration/Step1Identity";
import Step2ServiceSalary from "@/components/registration/Step2ServiceSalary";
import Step3Availability from "@/components/registration/Step3Availability";
import Step4MoreDetails from "@/components/registration/Step4MoreDetails";
import Step5Documents from "@/components/registration/Step5Documents";
import ReadinessDialog from "@/components/registration/ReadinessDialog";
import DuplicateDetectedDialog from "@/components/DuplicateDetectedDialog";
import { ServiceType } from "@/types/maid";
import { ArrowLeft, ArrowRight, Save, Loader2 } from "lucide-react";
import AppLayout from "@/components/layout/AppLayout";
import { supabase } from "@/integrations/supabase/client";
import { logActivity } from "@/lib/activityLogger";
import CoupleWizard, { COUPLE_STEPS, coupleStepError } from "@/components/registration/CoupleWizard";

const STEPS = ["Identity", "Service & Salary", "Availability", "More Details", "Documents"];

const isValidPhone = (p: string) => /^\d{10}$/.test(p.replace(/\s/g, ""));

export default function Register() {
  const navigate = useNavigate();
  const [showReadiness, setShowReadiness] = useState(true);
  const [started, setStarted] = useState(false);
  const [step, setStep] = useState(0);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [selectedServices, setSelectedServices] = useState<ServiceType[]>([]);
  const [primaryService, setPrimaryService] = useState("");
  const [saving, setSaving] = useState(false);
  const [phoneError, setPhoneError] = useState("");
  const [duplicate, setDuplicate] = useState<{ name: string; id: string } | null>(null);
  const { toast } = useToast();

  const update = (key: string, value: any) => {
    setFormData((p) => ({ ...p, [key]: value }));
    if (key === "phone") setPhoneError(value && !isValidPhone(value) ? "Enter valid 10-digit number" : "");
  };

  const isCouple = (formData.worker_type || "single_female") === "couple";
  const activeSteps = isCouple ? COUPLE_STEPS : STEPS;

  const stepError = (): string | null => {
    if (isCouple) return coupleStepError(step, formData, selectedServices);
    switch (step) {
      case 0:
        if (!formData.name?.trim()) return "Enter the maid's name";
        if (!formData.phone) return "Enter phone number";
        if (!isValidPhone(formData.phone)) return "Phone must be 10 digits";
        return null;
      case 1: {
        if (selectedServices.length === 0) return "Select at least one service";
        const missing = selectedServices.filter((s) => !(formData[`skills_${s}`]?.length > 0));
        if (missing.length > 0) return "Select at least 1 skill per service";
        if (!formData.work_type) return "Select preferred work type";
        if (!formData.work_hours) return "Select work hours";
        if (!(formData.work_areas?.length > 0)) return "Enter main work area";
        return null;
      }
      case 2: case 3: case 4: return null;
      default: return null;
    }
  };

  const handleNext = () => {
    const err = stepError();
    if (err) { toast({ title: "Missing info", description: err, variant: "destructive" }); return; }
    setStep(step + 1);
  };

  const handleSubmit = async () => {
    setSaving(true);
    try {
      const phone = formData.phone.trim();
      const [phoneDup, clientPhoneDup] = await Promise.all([
        supabase.from("maids").select("id, name").eq("phone", phone).is("deleted_at", null).limit(1),
        supabase.from("clients").select("id, client_name").eq("phone", phone).is("deleted_at", null).limit(1),
      ]);
      if (phoneDup.data && phoneDup.data.length > 0) {
        setDuplicate({ name: (phoneDup.data[0] as any).name, id: (phoneDup.data[0] as any).id });
        setSaving(false); return;
      }
      if (clientPhoneDup.data && clientPhoneDup.data.length > 0) {
        setDuplicate({ name: `Client "${(clientPhoneDup.data[0] as any).client_name}" already uses this phone`, id: (clientPhoneDup.data[0] as any).id });
        setSaving(false); return;
      }
      if (formData.aadhaar_number?.length === 12) {
        const { data: aDup } = await supabase.from("maids").select("id, name").eq("aadhaar_number", formData.aadhaar_number).is("deleted_at", null).limit(1);
        if (aDup && aDup.length > 0) { setDuplicate({ name: (aDup[0] as any).name, id: (aDup[0] as any).id }); setSaving(false); return; }
      }

      // Couple: also dedup-check Worker B
      if (formData.worker_type === "couple") {
        if (formData.partner_phone?.trim()) {
          const pp = formData.partner_phone.trim();
          const [bPhoneDup, bClientPhoneDup] = await Promise.all([
            supabase.from("maids").select("id, name").or(`phone.eq.${pp},partner_phone.eq.${pp}`).is("deleted_at", null).limit(1),
            supabase.from("clients").select("id, client_name").eq("phone", pp).is("deleted_at", null).limit(1),
          ]);
          if (bPhoneDup.data && bPhoneDup.data.length > 0) {
            setDuplicate({ name: `Worker B phone clash with ${(bPhoneDup.data[0] as any).name}`, id: (bPhoneDup.data[0] as any).id });
            setSaving(false); return;
          }
          if (bClientPhoneDup.data && bClientPhoneDup.data.length > 0) {
            setDuplicate({ name: `Worker B phone is already a client: ${(bClientPhoneDup.data[0] as any).client_name}`, id: (bClientPhoneDup.data[0] as any).id });
            setSaving(false); return;
          }
        }
        if (formData.partner_aadhaar_number?.length === 12) {
          const ba = formData.partner_aadhaar_number;
          const { data: bADup } = await supabase.from("maids").select("id, name").or(`aadhaar_number.eq.${ba},partner_aadhaar_number.eq.${ba}`).is("deleted_at", null).limit(1);
          if (bADup && bADup.length > 0) {
            setDuplicate({ name: `Worker B aadhaar clash with ${(bADup[0] as any).name}`, id: (bADup[0] as any).id });
            setSaving(false); return;
          }
        }
      }


      const skills: Record<string, string[]> = {};
      selectedServices.forEach((s) => { const sk = formData[`skills_${s}`]; if (sk?.length) skills[s] = sk; });

      let cook_details = null;
      if (selectedServices.includes("cook")) {
        cook_details = {
          diet_type: formData.diet_type || "both",
          cuisines: formData.cuisines || [],
          best_dishes: Array.isArray(formData.best_dishes) ? formData.best_dishes : (formData.best_dishes ? String(formData.best_dishes).split(",").map((s: string) => s.trim()).filter(Boolean) : []),
          selected_dishes: formData.selected_dishes || [],
        };
      }

      const work_area = (formData.work_areas || []).join(", ");

      let photo_url = null;
      if (formData.photo_file) {
        const ext = formData.photo_file.name.split(".").pop();
        const path = `photos/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
        const { error: upErr } = await supabase.storage.from("maid-documents").upload(path, formData.photo_file);
        if (!upErr) photo_url = supabase.storage.from("maid-documents").getPublicUrl(path).data.publicUrl;
      }

      const documents: { type: string; url: string; name: string }[] = [];
      for (const docKey of ["maid_photo", "aadhaar_front", "aadhaar_back"]) {
        if (formData[`${docKey}_file`]) {
          const file = formData[`${docKey}_file`];
          const ext = file.name.split(".").pop();
          const path = `docs/${Date.now()}_${docKey}.${ext}`;
          const { error: upErr } = await supabase.storage.from("maid-documents").upload(path, file);
          if (!upErr) documents.push({ type: docKey, url: supabase.storage.from("maid-documents").getPublicUrl(path).data.publicUrl, name: docKey.replace("_", " ") });
        }
      }
      if (formData.extra_documents?.length) {
        for (const doc of formData.extra_documents) {
          const ext = doc.name.split(".").pop();
          const path = `docs/${Date.now()}_extra_${Math.random().toString(36).slice(2)}.${ext}`;
          const { error: upErr } = await supabase.storage.from("maid-documents").upload(path, doc.file);
          if (!upErr) documents.push({ type: "other", url: supabase.storage.from("maid-documents").getPublicUrl(path).data.publicUrl, name: doc.name });
        }
      }

      // Partner documents (couple only)
      const partner_documents: { type: string; url: string; name: string }[] = [];
      if (formData.worker_type === "couple") {
        for (const docKey of ["partner_photo", "partner_aadhaar_front", "partner_aadhaar_back"]) {
          if (formData[`${docKey}_file`]) {
            const file = formData[`${docKey}_file`];
            const ext = file.name.split(".").pop();
            const path = `docs/${Date.now()}_${docKey}.${ext}`;
            const { error: upErr } = await supabase.storage.from("maid-documents").upload(path, file);
            if (!upErr) partner_documents.push({ type: docKey, url: supabase.storage.from("maid-documents").getPublicUrl(path).data.publicUrl, name: docKey.replace("_", " ") });
          }
        }
      }

      // Derive gender: couple → use Worker A's selected gender (default female); singles → from worker_type
      const wt = formData.worker_type || "single_female";
      const derivedGender = wt === "couple"
        ? (formData.gender || "female")
        : wt === "single_male" ? "male" : "female";

      const { error } = await supabase.from("maids").insert({
        name: formData.name.trim(),
        phone: phone,
        alt_phone: formData.alt_phone || null,
        email: formData.email || null,
        aadhaar_number: formData.aadhaar_number || null,
        age: formData.age ? parseInt(formData.age) : null,
        gender: derivedGender,
        religion: formData.religion || null,
        photo_url,
        work_area,
        current_address: formData.current_address || work_area || "",
        native_place: formData.native_place || null,
        services: selectedServices,
        primary_service: primaryService || selectedServices[0] || null,
        work_type: formData.work_type || "full_time",
        work_hours: formData.work_hours || "8",
        skills,
        cook_details,
        salary_expectation: formData.salary_max ? parseInt(formData.salary_max) : (formData.salary_expectation ? parseInt(formData.salary_expectation) : null),
        salary_min: formData.salary_min ? parseInt(formData.salary_min) : null,
        salary_max: formData.salary_max ? parseInt(formData.salary_max) : null,
        experience_years: formData.experience_years ? parseInt(formData.experience_years) : null,
        languages: formData.languages || [],
        caller_notes: [formData.caller_notes, formData.experience_notes ? `Experience: ${formData.experience_notes}` : null].filter(Boolean).join("\n\n") || null,
        lead_source: formData.lead_source || "other",
        lead_source_detail: formData.lead_source_detail || null,
        documents,
        date_of_birth: formData.date_of_birth || null,
        marriage_anniversary: formData.marriage_anniversary || null,
        community: formData.community || null,
        pet_friendly: formData.pet_friendly || false,
        pet_types_handled: formData.pet_types_handled || [],
        marital_status: formData.marital_status || null,
        divorce_notes: formData.divorce_notes || null,
        // Step 3 — availability
        available_now: formData.available_now ?? true,
        available_from: formData.available_from || null,
        already_working: formData.already_working ?? false,
        current_salary: formData.current_salary ?? null,
        joining_urgency: formData.joining_urgency || null,
        salary_negotiable: formData.salary_negotiable ?? true,
        // Address
        address_flat: formData.address_flat || null,
        address_building: formData.address_building || null,
        address_landmark: formData.address_landmark || null,
        address_area: formData.address_area || null,
        address_city: formData.address_city || null,
        address_state: formData.address_state || null,
        address_pincode: formData.address_pincode || null,
        // Worker type / partner (couple support)
        worker_type: wt,
        partner_name: wt === "couple" ? (formData.partner_name || null) : null,
        partner_age: wt === "couple" && formData.partner_age ? parseInt(formData.partner_age) : null,
        partner_phone: wt === "couple" ? (formData.partner_phone || null) : null,
        partner_skills: wt === "couple" ? (formData.partner_skills || []) : [], // legacy flat list (kept for compat)
        partner_skills_detailed: wt === "couple" ? {
          ...(formData.partner_skills_detailed || {}),
          __meta: {
            services: formData.partner_services || [],
            primary_service: formData.partner_primary_service || null,
            cook_details: formData.partner_cook_details || null,
          },
        } : {},
        partner_experience_years: wt === "couple" && formData.partner_experience_years ? parseInt(formData.partner_experience_years) : null,
        partner_languages: wt === "couple" ? (formData.partner_languages || []) : [],
        partner_driving_license: wt === "couple" ? !!formData.partner_driving_license : false,
        partner_gender: wt === "couple" ? (formData.partner_gender || null) : null,
        partner_aadhaar_number: wt === "couple" ? (formData.partner_aadhaar_number || null) : null,
        partner_documents: wt === "couple" ? partner_documents : [],
        both_live_in: wt === "couple" ? !!formData.both_live_in : false,
      } as any);

      if (error) {
        toast({ title: "Error", description: error.message, variant: "destructive" });
      } else {
        logActivity("maid_added", `Registered maid "${formData.name}"`, "maid");
        toast({ title: "Maid Registered ✅", description: `${formData.name} saved.` });
        setStep(0); setFormData({}); setSelectedServices([]); setPrimaryService("");
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <AppLayout>
        <ReadinessDialog
          open={showReadiness && !started}
          onConfirm={() => { setShowReadiness(false); setStarted(true); }}
          onCancel={() => { setShowReadiness(false); navigate("/"); }}
        />
        <div className="mx-auto max-w-3xl">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold text-foreground">{isCouple ? "Register Couple Workers" : "Register New Maid"}</h2>
            {/* Worker Type quick switch — visible always so caller can flip into Couple mode */}
            <div className="flex gap-1 rounded-md border bg-muted/40 p-0.5">
              {[
                { v: "single_female", l: "👩 Single F" },
                { v: "single_male", l: "👨 Single M" },
                { v: "couple", l: "👫 Couple" },
              ].map((wt) => {
                const active = (formData.worker_type || "single_female") === wt.v;
                return (
                  <button key={wt.v} type="button"
                    onClick={() => { update("worker_type", wt.v); setStep(0); }}
                    className={`rounded px-2.5 py-1 text-[11px] transition ${active ? "bg-primary text-primary-foreground font-medium" : "text-muted-foreground hover:bg-muted"}`}>
                    {wt.l}
                  </button>
                );
              })}
            </div>
          </div>
          <StepIndicator steps={activeSteps} currentStep={step} />
          <Card>
            <CardContent className="p-3 sm:p-4">
              {isCouple ? (
                <CoupleWizard
                  step={step}
                  data={formData}
                  onChange={update}
                  selectedServices={selectedServices}
                  setSelectedServices={setSelectedServices}
                  primaryService={primaryService}
                  setPrimaryService={setPrimaryService}
                  phoneError={phoneError}
                />
              ) : (
                <>
                  {step === 0 && <Step1Identity data={formData} onChange={update} phoneError={phoneError} selectedServices={selectedServices} />}
                  {step === 1 && <Step2ServiceSalary data={formData} onChange={update} selectedServices={selectedServices} setSelectedServices={setSelectedServices} primaryService={primaryService} setPrimaryService={setPrimaryService} />}
                  {step === 2 && <Step3Availability data={formData} onChange={update} />}
                  {step === 3 && <Step4MoreDetails data={formData} onChange={update} />}
                  {step === 4 && <Step5Documents data={formData} onChange={update} />}
                </>
              )}

              <div className="mt-4 flex gap-2">
                {step > 0 && (
                  <Button variant="outline" onClick={() => setStep(step - 1)} className="flex-1" disabled={saving}>
                    <ArrowLeft className="mr-1 h-4 w-4" /> Back
                  </Button>
                )}
                {step < activeSteps.length - 1 ? (
                  <Button onClick={handleNext} className="flex-1">
                    Next <ArrowRight className="ml-1 h-4 w-4" />
                  </Button>
                ) : (
                  <Button onClick={handleSubmit} className="flex-1" disabled={saving}>
                    {saving ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Save className="mr-1 h-4 w-4" />}
                    {saving ? "Saving…" : isCouple ? "Save Couple" : "Save Maid"}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </AppLayout>

      {duplicate && (
        <DuplicateDetectedDialog
          open={!!duplicate}
          onClose={() => setDuplicate(null)}
          entityType="maid"
          entityName={duplicate.name}
          entityId={duplicate.id}
          onView={() => { setDuplicate(null); navigate(`/maid/${duplicate.id}`); }}
        />
      )}
    </>
  );
}
