import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import StepIndicator from "@/components/registration/StepIndicator";
import BasicInfoStep from "@/components/registration/BasicInfoStep";
import LocationStep from "@/components/registration/LocationStep";
import ServiceSelectionStep from "@/components/registration/ServiceSelectionStep";
import SkillsStep from "@/components/registration/SkillsStep";
import DocumentsStep from "@/components/registration/DocumentsStep";
import ChangeReasonDialog from "@/components/ChangeReasonDialog";
import { ServiceType } from "@/types/maid";
import { ArrowLeft, ArrowRight, Save, Loader2 } from "lucide-react";
import AppLayout from "@/components/layout/AppLayout";
import { supabase } from "@/integrations/supabase/client";
import { logActivity } from "@/lib/activityLogger";

const STEPS = ["Basic Info", "Location", "Services", "Skills", "Documents"];

export default function EditMaid() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [originalData, setOriginalData] = useState<Record<string, any>>({});
  const [selectedServices, setSelectedServices] = useState<ServiceType[]>([]);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showReason, setShowReason] = useState(false);
  const [triedNext, setTriedNext] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    const isValidUuid = (value?: string) =>
      !!value && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

    const fetchMaid = async () => {
      if (!isValidUuid(id)) {
        toast({ title: "Invalid maid edit link", description: "Open Edit from a maid profile so the real maid ID is included.", variant: "destructive" });
        navigate("/maids");
        setLoading(false);
        return;
      }

      const { data, error } = await supabase.from("maids").select("*").eq("id", id).maybeSingle();
      if (error || !data) {
        toast({ title: "Maid not found", description: error?.message, variant: "destructive" });
        navigate("/maids");
        setLoading(false);
        return;
      }
      const m = data as any;
      const fd: Record<string, any> = {
        name: m.name,
        phone: m.phone,
        alt_phone: m.alt_phone || "",
        email: m.email || "",
        aadhaar_number: m.aadhaar_number || "",
        age: m.age?.toString() || "",
        gender: m.gender,
        religion: m.religion || "",
        work_type: m.work_type,
        work_hours: m.work_hours,
        start_time: m.start_time || "",
        end_time: m.end_time || "",
        current_address: m.current_address,
        native_place: m.native_place || "",
        salary_expectation: m.salary_expectation?.toString() || "",
        experience_years: m.experience_years?.toString() || "",
        languages: m.languages || [],
        caller_notes: m.caller_notes || "",
        referred_by_name: m.referred_by_name || "",
        referred_by_phone: m.referred_by_phone || "",
        lead_source: m.lead_source || "other",
        acquisition_cost: m.acquisition_cost?.toString() || "0",
        photo_preview: m.photo_url || "",
      };
      // Parse work areas
      const areas = m.work_area?.split(", ") || [];
      fd.work_areas = areas;
      // Parse skills
      const skills = (m.skills || {}) as Record<string, string[]>;
      Object.entries(skills).forEach(([svc, arr]) => {
        fd[`skills_${svc}`] = arr;
      });
      // Parse cook details
      if (m.cook_details) {
        const cd = m.cook_details as any;
        fd.diet_type = cd.diet_type || "";
        fd.cuisines = cd.cuisines || [];
        fd.best_dishes = Array.isArray(cd.best_dishes) ? cd.best_dishes : (cd.best_dishes ? String(cd.best_dishes).split(",").map((s: string) => s.trim()).filter(Boolean) : []);
        fd.selected_dishes = cd.selected_dishes || [];
        // Parse diet_type into list for checkboxes
        if (cd.diet_type) {
          fd.diet_type_list = cd.diet_type.split(", ").filter(Boolean);
        }
      }
      // Referral type
      if (m.lead_source === "referral") {
        fd.referral_type = m.acquisition_cost > 0 ? "paid" : "free";
      }

      setFormData(fd);
      setOriginalData(fd);
      setSelectedServices((m.services || []) as ServiceType[]);
      setLoading(false);
    };
    fetchMaid();
  }, [id, navigate, toast]);

  const update = (key: string, value: any) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const canNext = () => {
    switch (step) {
      case 0: return formData.name?.trim() && formData.phone;
      case 1: return (formData.work_areas?.length > 0 || formData.work_area_other) && formData.current_address;
      case 2: return selectedServices.length > 0;
      case 3: {
        if (!formData.work_type || !formData.work_hours) return false;
        return selectedServices.every((s) => (formData[`skills_${s}`]?.length || 0) > 0);
      }
      default: return true;
    }
  };

  const handleNext = () => {
    if (!canNext()) {
      setTriedNext(true);
      return;
    }
    setTriedNext(false);
    setStep(step + 1);
  };

  const handleSaveWithReason = async (reason: string) => {
    setShowReason(false);
    setSaving(true);
    try {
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
          best_dishes: Array.isArray(formData.best_dishes) ? formData.best_dishes : (formData.best_dishes ? String(formData.best_dishes).split(",").map((s: string) => s.trim()).filter(Boolean) : []),
          selected_dishes: formData.selected_dishes || [],
        };
      }

      const workAreas = [...(formData.work_areas || [])];
      if (formData.work_area_other?.trim()) workAreas.push(formData.work_area_other.trim());
      const work_area = workAreas.join(", ");

      // Upload new photo if changed
      let photo_url = formData.photo_preview || null;
      if (formData.photo_file) {
        const ext = formData.photo_file.name.split(".").pop();
        const path = `photos/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
        const { error: upErr } = await supabase.storage.from("maid-documents").upload(path, formData.photo_file);
        if (!upErr) {
          const { data: urlData } = supabase.storage.from("maid-documents").getPublicUrl(path);
          photo_url = urlData.publicUrl;
        }
      }

      const updateData = {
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
      };

      const { error } = await supabase.from("maids").update(updateData as any).eq("id", id!);

      if (error) {
        toast({ title: "Error", description: error.message, variant: "destructive" });
      } else {
        // Log changes
        const changedFields = Object.keys(updateData).filter((k) => {
          return JSON.stringify((updateData as any)[k]) !== JSON.stringify(originalData[k]);
        });
        if (changedFields.length > 0) {
          await supabase.from("change_logs").insert(
            changedFields.map((field) => ({
              entity_type: "maid",
              entity_id: id!,
              field_name: field,
              old_value: JSON.stringify(originalData[field] ?? null),
              new_value: JSON.stringify((updateData as any)[field] ?? null),
              reason,
              changed_by: "Admin",
            }))
          );
        }
        logActivity("maid_edited", `Edited maid "${formData.name}" - ${reason}`, "maid", id);
        toast({ title: "Maid Updated! ✅", description: `${formData.name} has been updated.` });
        navigate(`/maid/${id}`);
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <AppLayout><div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div></AppLayout>;
  }

  return (
    <AppLayout>
      <div className="mx-auto max-w-2xl">
        <div className="mb-4 flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => navigate(`/maid/${id}`)}>
            <ArrowLeft className="mr-1 h-4 w-4" /> Back to Profile
          </Button>
          <h2 className="text-xl font-bold text-foreground">Edit Maid</h2>
        </div>
        <StepIndicator steps={STEPS} currentStep={step} />

        <Card>
          <CardContent className="p-4 sm:p-6">
            {step === 0 && <BasicInfoStep data={formData} onChange={update} />}
            {step === 1 && <LocationStep data={formData} onChange={update} />}
            {step === 2 && <ServiceSelectionStep selected={selectedServices} onChange={setSelectedServices} />}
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
                <Button onClick={() => setShowReason(true)} className="flex-1" disabled={saving}>
                  {saving ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Save className="mr-1 h-4 w-4" />}
                  {saving ? "Saving..." : "Save Changes"}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <ChangeReasonDialog
        open={showReason}
        onClose={() => setShowReason(false)}
        onConfirm={handleSaveWithReason}
      />
    </AppLayout>
  );
}
