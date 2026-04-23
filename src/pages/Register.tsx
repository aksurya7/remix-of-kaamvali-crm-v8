import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import StepIndicator from "@/components/registration/StepIndicator";
import BasicInfoStep from "@/components/registration/BasicInfoStep";
import LocationStep from "@/components/registration/LocationStep";
import ServiceSelectionStep from "@/components/registration/ServiceSelectionStep";
import SkillsStep from "@/components/registration/SkillsStep";
import DocumentsStep from "@/components/registration/DocumentsStep";
import ReadinessDialog from "@/components/registration/ReadinessDialog";
import DuplicateDetectedDialog from "@/components/DuplicateDetectedDialog";
import { ServiceType } from "@/types/maid";
import { ArrowLeft, ArrowRight, Save, Loader2 } from "lucide-react";
import AppLayout from "@/components/layout/AppLayout";
import { supabase } from "@/integrations/supabase/client";
import { logActivity } from "@/lib/activityLogger";

const STEPS = ["Basic Info", "Location", "Services", "Skills", "Documents"];

function isValidPhone(phone: string): boolean {
  return /^\d{10}$/.test(phone.replace(/\s/g, ""));
}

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
  const [triedNext, setTriedNext] = useState(false);
  const [duplicate, setDuplicate] = useState<{ name: string; id: string } | null>(null);
  const { toast } = useToast();

  const update = (key: string, value: any) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
    if (key === "phone") {
      setPhoneError(value && !isValidPhone(value) ? "Enter valid 10-digit number" : "");
    }
  };

  const canNext = () => {
    switch (step) {
      case 0: return formData.name?.trim() && formData.phone && isValidPhone(formData.phone);
      case 1: return (formData.address_area || formData.work_areas?.length > 0 || formData.work_area_other) && (formData.address_area || formData.address_city || formData.current_address);
      case 2: return selectedServices.length > 0;
      case 3: {
        if (!formData.work_type || !formData.work_hours) return false;
        return selectedServices.every((s) => (formData[`skills_${s}`]?.length || 0) > 0);
      }
      default: return true;
    }
  };

  const getStepError = (): string | null => {
    switch (step) {
      case 0:
        if (!formData.name?.trim()) return "Please enter the maid's name";
        if (!formData.phone) return "Please enter a phone number";
        if (!isValidPhone(formData.phone)) return "Phone must be 10 digits";
        return null;
      case 1:
        if (!formData.address_area && !(formData.work_areas?.length > 0 || formData.work_area_other)) return "Please enter Area / Locality";
        if (!formData.address_city && !formData.current_address) return "Please enter City";
        return null;
      case 2:
        if (selectedServices.length === 0) return "Please select at least one service";
        return null;
      case 3: {
        if (!formData.work_type) return "Please select work type";
        if (!formData.work_hours) return "Please select work hours";
        const missing = selectedServices.filter((s) => !(formData[`skills_${s}`]?.length > 0));
        if (missing.length > 0) return `Please select at least 1 skill for each service`;
        return null;
      }
      default: return null;
    }
  };

  const handleNext = () => {
    if (!canNext()) {
      setTriedNext(true);
      const errorMsg = getStepError();
      if (errorMsg) {
        toast({ title: "Missing Information", description: errorMsg, variant: "destructive" });
      }
      return;
    }
    setTriedNext(false);
    setStep(step + 1);
  };

  const handleSubmit = async () => {
    setSaving(true);
    try {
      // Duplicate detection
      const phone = formData.phone.trim();
      let dupQuery = supabase.from("maids").select("id, name").eq("phone", phone).is("deleted_at", null).limit(1);
      const { data: phoneDup } = await dupQuery;
      if (phoneDup && phoneDup.length > 0) {
        setDuplicate({ name: (phoneDup[0] as any).name, id: (phoneDup[0] as any).id });
        setSaving(false);
        return;
      }
      if (formData.aadhaar_number && formData.aadhaar_number.length === 12) {
        const { data: aadhaarDup } = await supabase.from("maids").select("id, name").eq("aadhaar_number", formData.aadhaar_number).is("deleted_at", null).limit(1);
        if (aadhaarDup && aadhaarDup.length > 0) {
          setDuplicate({ name: (aadhaarDup[0] as any).name, id: (aadhaarDup[0] as any).id });
          setSaving(false);
          return;
        }
      }
      const skills: Record<string, string[]> = {};
      selectedServices.forEach((s) => {
        const sk = formData[`skills_${s}`];
        if (sk?.length) skills[s] = sk;
      });

      let cook_details = null;
      if (selectedServices.includes("cook")) {
        cook_details = {
          diet_type: formData.diet_type || "both",
          cuisines: formData.cuisines || [],
          best_dishes: formData.best_dishes || "",
          selected_dishes: formData.selected_dishes || [],
        };
      }

      const workAreas = [...(formData.work_areas || [])];
      if (formData.work_area_other?.trim()) workAreas.push(formData.work_area_other.trim());
      const work_area = workAreas.join(", ");

      let photo_url = null;
      if (formData.photo_file) {
        const ext = formData.photo_file.name.split(".").pop();
        const path = `photos/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
        const { error: upErr } = await supabase.storage.from("maid-documents").upload(path, formData.photo_file);
        if (!upErr) {
          const { data: urlData } = supabase.storage.from("maid-documents").getPublicUrl(path);
          photo_url = urlData.publicUrl;
        }
      }

      const documents: { type: string; url: string; name: string }[] = [];
      for (const docKey of ["maid_photo", "aadhaar_front", "aadhaar_back"]) {
        if (formData[`${docKey}_file`]) {
          const file = formData[`${docKey}_file`];
          const ext = file.name.split(".").pop();
          const path = `docs/${Date.now()}_${docKey}.${ext}`;
          const { error: upErr } = await supabase.storage.from("maid-documents").upload(path, file);
          if (!upErr) {
            const { data: urlData } = supabase.storage.from("maid-documents").getPublicUrl(path);
            documents.push({ type: docKey, url: urlData.publicUrl, name: docKey.replace("_", " ") });
          }
        }
      }
      if (formData.extra_documents?.length) {
        for (const doc of formData.extra_documents) {
          const ext = doc.name.split(".").pop();
          const path = `docs/${Date.now()}_extra_${Math.random().toString(36).slice(2)}.${ext}`;
          const { error: upErr } = await supabase.storage.from("maid-documents").upload(path, doc.file);
          if (!upErr) {
            const { data: urlData } = supabase.storage.from("maid-documents").getPublicUrl(path);
            documents.push({ type: "other", url: urlData.publicUrl, name: doc.name });
          }
        }
      }

      const { error } = await supabase.from("maids").insert({
        name: formData.name.trim(),
        phone: formData.phone.trim(),
        alt_phone: formData.alt_phone || null,
        email: formData.email || null,
        aadhaar_number: formData.aadhaar_number || null,
        age: formData.age ? parseInt(formData.age) : null,
        gender: formData.gender || "female",
        religion: formData.religion || null,
        photo_url,
        work_area,
        current_address: formData.current_address,
        native_place: formData.native_place || null,
        services: selectedServices,
        primary_service: primaryService || selectedServices[0] || null,
        work_type: formData.work_type || "full_time",
        work_hours: formData.work_hours || "8",
        start_time: formData.work_hours === "24" ? null : (formData.start_time || null),
        end_time: formData.work_hours === "24" ? null : (formData.end_time || null),
        skills,
        cook_details,
        salary_expectation: formData.salary_expectation ? parseInt(formData.salary_expectation) : null,
        experience_years: formData.experience_years ? parseInt(formData.experience_years) : null,
        languages: formData.languages || [],
        caller_notes: formData.caller_notes || null,
        referred_by_name: formData.referred_by_name || null,
        referred_by_phone: formData.referred_by_phone || null,
        lead_source: formData.lead_source || "other",
        acquisition_cost: formData.acquisition_cost ? parseInt(formData.acquisition_cost) : 0,
        documents,
        date_of_birth: formData.date_of_birth || null,
        marriage_anniversary: formData.marriage_anniversary || null,
        community: formData.community || null,
        pet_friendly: formData.pet_friendly || false,
        pet_types_handled: formData.pet_types_handled || [],
        marital_status: formData.marital_status || null,
        divorce_notes: formData.divorce_notes || null,
        salary_min: formData.salary_min ? parseInt(formData.salary_min) : null,
        salary_max: formData.salary_max ? parseInt(formData.salary_max) : null,
        lead_source_detail: formData.lead_source_detail || null,
        // Structured address (additive)
        address_flat: formData.address_flat || null,
        address_building: formData.address_building || null,
        address_landmark: formData.address_landmark || null,
        address_area: formData.address_area || null,
        address_city: formData.address_city || null,
        address_state: formData.address_state || null,
        address_pincode: formData.address_pincode || null,
      } as any);

      if (error) {
        toast({ title: "Error", description: error.message, variant: "destructive" });
      } else {
        logActivity("maid_added", `Registered maid "${formData.name}"`, "maid");
        toast({ title: "Maid Registered! ✅", description: `${formData.name} has been saved to the database.` });
        setStep(0);
        setFormData({});
        setSelectedServices([]);
        setPrimaryService("");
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
      <div className="mx-auto max-w-2xl">
        <h2 className="mb-4 text-xl font-bold text-foreground">Register New Maid</h2>
        <StepIndicator steps={STEPS} currentStep={step} />

        <Card>
          <CardContent className="p-4 sm:p-6">
            {step === 0 && <BasicInfoStep data={formData} onChange={update} phoneError={phoneError} />}
            {step === 1 && <LocationStep data={formData} onChange={update} />}
            {step === 2 && <ServiceSelectionStep selected={selectedServices} onChange={setSelectedServices} primaryService={primaryService} onPrimaryChange={setPrimaryService} />}
            {step === 3 && <SkillsStep services={selectedServices} data={formData} onChange={update} showValidation={triedNext} />}
            {step === 4 && <DocumentsStep data={formData} onChange={update} />}

            <div className="mt-6 flex gap-3">
              {step > 0 && (
                <Button variant="outline" onClick={() => setStep(step - 1)} className="flex-1" disabled={saving}>
                  <ArrowLeft className="mr-1 h-4 w-4" /> Back
                </Button>
              )}
              {step < STEPS.length - 1 ? (
                <Button onClick={handleNext} className="flex-1">
                  Next <ArrowRight className="ml-1 h-4 w-4" />
                </Button>
              ) : (
                <Button onClick={handleSubmit} className="flex-1" disabled={saving}>
                  {saving ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Save className="mr-1 h-4 w-4" />}
                  {saving ? "Saving..." : "Save Maid"}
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
