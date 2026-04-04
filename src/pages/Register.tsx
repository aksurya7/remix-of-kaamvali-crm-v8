import { useState } from "react";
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
import { ServiceType } from "@/types/maid";
import { ArrowLeft, ArrowRight, Save } from "lucide-react";
import AppLayout from "@/components/layout/AppLayout";

const STEPS = ["Basic Info", "Location", "Services", "Skills", "Documents"];

export default function Register() {
  const [showReadiness, setShowReadiness] = useState(true);
  const [started, setStarted] = useState(false);
  const [step, setStep] = useState(0);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [selectedServices, setSelectedServices] = useState<ServiceType[]>([]);
  const { toast } = useToast();

  const update = (key: string, value: any) => setFormData((prev) => ({ ...prev, [key]: value }));

  const canNext = () => {
    switch (step) {
      case 0: return formData.name && formData.phone;
      case 1: return (formData.work_areas?.length > 0 || formData.work_area_other) && formData.current_address;
      case 2: return selectedServices.length > 0;
      case 3: return formData.work_type && formData.work_hours;
      default: return true;
    }
  };

  const handleSubmit = () => {
    toast({ title: "Maid Registered!", description: `${formData.name} has been saved successfully.` });
    setStep(0);
    setFormData({});
    setSelectedServices([]);
  };

  return (
    <AppLayout>
      <ReadinessDialog
        open={showReadiness && !started}
        onConfirm={() => { setShowReadiness(false); setStarted(true); }}
        onCancel={() => { setShowReadiness(false); setStarted(true); }}
      />
      <div className="mx-auto max-w-2xl">
        <h2 className="mb-4 text-xl font-bold text-foreground">Register New Maid</h2>
        <StepIndicator steps={STEPS} currentStep={step} />

        <Card>
          <CardContent className="p-4 sm:p-6">
            {step === 0 && <BasicInfoStep data={formData} onChange={update} />}
            {step === 1 && <LocationStep data={formData} onChange={update} />}
            {step === 2 && <ServiceSelectionStep selected={selectedServices} onChange={setSelectedServices} />}
            {step === 3 && <SkillsStep services={selectedServices} data={formData} onChange={update} />}
            {step === 4 && <DocumentsStep data={formData} onChange={update} />}

            <div className="mt-6 flex gap-3">
              {step > 0 && (
                <Button variant="outline" onClick={() => setStep(step - 1)} className="flex-1">
                  <ArrowLeft className="mr-1 h-4 w-4" /> Back
                </Button>
              )}
              {step < STEPS.length - 1 ? (
                <Button onClick={() => setStep(step + 1)} disabled={!canNext()} className="flex-1">
                  Next <ArrowRight className="ml-1 h-4 w-4" />
                </Button>
              ) : (
                <Button onClick={handleSubmit} className="flex-1">
                  <Save className="mr-1 h-4 w-4" /> Save Maid
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
