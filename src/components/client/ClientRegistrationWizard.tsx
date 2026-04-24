import { useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { logActivity } from "@/lib/activityLogger";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, ChevronRight, ChevronLeft, Zap, SkipForward } from "lucide-react";
import Step1FastEntry from "./steps/Step1FastEntry";
import Step2Requirements from "./steps/Step2Requirements";
import Step4Commercial from "./steps/Step4Commercial";
import Step6SpecialDates from "./steps/Step6SpecialDates";
import ProfileCompletionBar from "@/components/ProfileCompletionBar";

// Contracts are intentionally NOT created in the registration wizard.
// They are triggered by the pipeline → "closed" stage popup, or via the
// "Create Contract" button on the Client Profile page.
const STEPS = [
  { id: 1, label: "Basic Info", icon: "📋" },
  { id: 2, label: "Requirements", icon: "📌" },
  { id: 3, label: "Commercial", icon: "💰" },
  { id: 4, label: "Special Dates", icon: "💝" },
];

interface Props {
  pipelineStages: { id: string; name: string; category: string }[];
  onClientSaved: () => void;
}

export default function ClientRegistrationWizard({ pipelineStages, onClientSaved }: Props) {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<Record<string, any>>({});
  const [savedClientId, setSavedClientId] = useState<string | null>(null);
  const [savedClientName, setSavedClientName] = useState("");
  const [saving, setSaving] = useState(false);
  const [phoneStatus, setPhoneStatus] = useState<"idle" | "checking" | "valid" | "duplicate" | "invalid">("idle");
  const { toast } = useToast();

  const u = useCallback((k: string, v: any) => setForm((p) => ({ ...p, [k]: v })), []);

  const saveClient = async () => {
    if (!form.client_name?.trim()) {
      toast({ title: "Name is required", variant: "destructive" });
      return false;
    }
    const phone = (form.phone || "").replace(/\s/g, "");
    if (!phone || !/^\d{10}$/.test(phone)) {
      toast({ title: "Valid 10-digit phone required", variant: "destructive" });
      return false;
    }

    setSaving(true);

    // Cross-table duplicate check (clients + maids)
    const [clientDup, maidDup] = await Promise.all([
      supabase.from("clients").select("id, client_name").eq("phone", phone).is("deleted_at", null).limit(1),
      supabase.from("maids").select("id, name").eq("phone", phone).is("deleted_at", null).limit(1),
    ]);
    if (clientDup.data && clientDup.data.length > 0) {
      toast({ title: "Duplicate Found", description: `Client "${(clientDup.data[0] as any).client_name}" already has this phone`, variant: "destructive" });
      setSaving(false);
      return false;
    }
    if (maidDup.data && maidDup.data.length > 0) {
      toast({ title: "Duplicate Found", description: `Maid "${(maidDup.data[0] as any).name}" already has this phone`, variant: "destructive" });
      setSaving(false);
      return false;
    }

    const payload: any = {
      client_name: form.client_name.trim(),
      phone,
      location: "",
      services_needed: [],
      pipeline_stage: pipelineStages[0]?.name || "fresh",
    };

    const { data: inserted, error } = await supabase.from("clients").insert(payload).select("id").single();
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
      setSaving(false);
      return false;
    }

    setSavedClientId(inserted.id);
    setSavedClientName(form.client_name.trim());
    logActivity("client_added", `Added client "${form.client_name}"`, "client", inserted.id);
    toast({ title: "✅ Client saved", description: "Now add requirements." });
    setSaving(false);
    return true;
  };

  const updateClient = async (updates: Record<string, any>) => {
    if (!savedClientId) return;
    const { error } = await supabase.from("clients").update(updates as any).eq("id", savedClientId);
    if (error) {
      toast({ title: "Error saving", description: error.message, variant: "destructive" });
    }
  };

  const handleNext = async () => {
    if (step === 1) {
      const needsInitialSave = !savedClientId;
      if (needsInitialSave) {
        const ok = await saveClient();
        if (!ok) return;
      }
      setStep(2);
      if (needsInitialSave) void onClientSaved();
      return;
    }
    if (step === 3) {
      // Commercial
      await updateClient({
        lead_type: form.lead_type || "unknown",
        ready_to_pay_status: form.ready_to_pay_status || "not_asked",
        ready_to_pay: form.ready_to_pay_status === "yes",
        contract_offer_amount: parseInt(form.contract_offer_amount) || 0,
        lead_score: parseInt(form.lead_score) || 0,
        score_note: form.score_note || null,
        pipeline_stage: form.pipeline_stage || pipelineStages[0]?.name || "fresh",
        lost_reason: form.lost_reason || null,
        hold_reason: form.hold_reason || null,
        special_requirements: form.special_requirements || null,
        lead_source: form.lead_source || null,
        lead_source_detail: form.lead_source_detail || null,
      });
    }
    if (step === 4) {
      // Contract
      await updateClient({
        enrolled_status: form.enrolled_status || "not_enrolled",
        contract_start_date: form.contract_start_date || null,
        contract_end_date: form.contract_end_date || null,
        payment_mode: form.payment_mode || null,
        payment_details: form.payment_details || null,
        contract_document_url: form.contract_document_url || null,
        payment_screenshot_url: form.payment_screenshot_url || null,
      });
    }
    if (step === 5) {
      // Special Dates
      await updateClient({
        date_of_birth: form.date_of_birth || null,
        marriage_anniversary: form.marriage_anniversary || null,
        special_dates: form.special_dates || [],
      });
      toast({ title: "Client profile complete! 🎉" });
      resetForm();
      return;
    }
    setStep((s) => Math.min(s + 1, 5));
  };

  const handleSkip = () => setStep((s) => Math.min(s + 1, 5));

  const resetForm = () => {
    setStep(1);
    setForm({});
    setSavedClientId(null);
    setSavedClientName("");
  };

  const getWizardCompletion = () => {
    const fields = [
      !!form.client_name,
      !!form.phone,
      !!savedClientId,
      !!form.lead_type && form.lead_type !== "unknown",
      (parseInt(form.lead_score) || 0) > 0,
      !!form.ready_to_pay_status && form.ready_to_pay_status !== "not_asked",
      (form.special_dates || []).length > 0,
    ];
    const filled = fields.filter(Boolean).length;
    const missing: string[] = [];
    if (!form.client_name) missing.push("Name");
    if (!form.phone) missing.push("Phone");
    if (!savedClientId) missing.push("Save Client");
    if (!form.lead_type || form.lead_type === "unknown") missing.push("Lead Type");
    if (!(parseInt(form.lead_score) || 0)) missing.push("Lead Score");
    if (!(form.special_dates || []).length) missing.push("Special Dates");
    return { percentage: Math.round((filled / fields.length) * 100), missing };
  };

  const completion = getWizardCompletion();

  return (
    <div className="space-y-4">
      {/* Step Indicator */}
      <div className="flex items-center gap-1 overflow-x-auto pb-2">
        {STEPS.map((s, i) => {
          const isActive = step === s.id;
          const isDone = step > s.id;
          const isLocked = s.id > 1 && !savedClientId;
          return (
            <div key={s.id} className="flex items-center">
              <button
                onClick={() => !isLocked && setStep(s.id)}
                disabled={isLocked}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap ${
                  isActive
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : isDone
                    ? "bg-primary/10 text-primary"
                    : isLocked
                    ? "bg-muted text-muted-foreground/50 cursor-not-allowed"
                    : "bg-muted text-muted-foreground hover:bg-muted-foreground/10"
                }`}
              >
                {isDone ? <Check className="h-3 w-3" /> : <span>{s.icon}</span>}
                <span className="hidden sm:inline">{s.label}</span>
                <span className="sm:hidden">{s.id}</span>
              </button>
              {i < STEPS.length - 1 && (
                <ChevronRight className="h-3 w-3 text-muted-foreground/40 mx-0.5 shrink-0" />
              )}
            </div>
          );
        })}
      </div>

      <ProfileCompletionBar percentage={completion.percentage} missing={completion.missing} />

      {savedClientId && (
        <div className="flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2">
          <Check className="h-4 w-4 text-primary" />
          <span className="text-sm font-medium text-primary">{savedClientName}</span>
          <Badge variant="secondary" className="text-[10px]">Saved</Badge>
          <Button size="sm" variant="ghost" className="ml-auto text-xs" onClick={resetForm}>
            + New Client
          </Button>
        </div>
      )}

      <Card>
        <CardContent className="p-4 sm:p-6">
          {step === 1 && (
            <Step1FastEntry
              form={form}
              onChange={u}
              disabled={!!savedClientId}
              onPhoneStatusChange={setPhoneStatus}
            />
          )}
          {step === 2 && (
            savedClientId ? (
              <Step2Requirements clientId={savedClientId} />
            ) : (
              <div className="text-center py-6 text-sm text-muted-foreground">
                Please save client in Step 1 first.
              </div>
            )
          )}
          {step === 3 && <Step4Commercial form={form} onChange={u} pipelineStages={pipelineStages} />}
          {step === 4 && <Step5Contract form={form} onChange={u} clientId={savedClientId} />}
          {step === 5 && <Step6SpecialDates form={form} onChange={u} />}
        </CardContent>
      </Card>

      <div className="flex items-center justify-between gap-2">
        <Button variant="outline" size="sm" onClick={() => setStep((s) => Math.max(s - 1, 1))} disabled={step === 1}>
          <ChevronLeft className="mr-1 h-3 w-3" /> Back
        </Button>
        <div className="flex items-center gap-2">
          {step > 1 && step < 5 && (
            <Button variant="ghost" size="sm" onClick={handleSkip}>
              <SkipForward className="mr-1 h-3 w-3" /> Skip
            </Button>
          )}
          <Button
            size="sm"
            onClick={handleNext}
            disabled={
              saving ||
              (step === 1 && !savedClientId && (phoneStatus === "duplicate" || phoneStatus === "invalid" || phoneStatus === "checking"))
            }
          >
            {saving ? "Saving..." : step === 1 && !savedClientId ? (
              <><Zap className="mr-1 h-3 w-3" /> Save & Continue</>
            ) : step === 5 ? (
              <><Check className="mr-1 h-3 w-3" /> Finish</>
            ) : (
              <>Next <ChevronRight className="ml-1 h-3 w-3" /></>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
