import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { Card, CardContent } from "@/components/ui/card";
import SmartSelect from "@/components/SmartSelect";
import LeadSourceSelector from "@/components/shared/LeadSourceSelector";

interface Props {
  form: Record<string, any>;
  onChange: (k: string, v: any) => void;
  pipelineStages: { id: string; name: string; category: string }[];
}

export default function Step4Commercial({ form, onChange, pipelineStages }: Props) {
  const showLostReason = form.pipeline_stage === "Lost";
  const showHoldReason = form.pipeline_stage === "On Hold";

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-lg">💰</span>
        <h3 className="text-sm font-semibold text-foreground">Commercial & Lead Qualification</h3>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label className="text-xs">Lead Type</Label>
          <Select value={form.lead_type || "unknown"} onValueChange={(v) => onChange("lead_type", v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="unknown">Unknown</SelectItem>
              <SelectItem value="legit">✅ Legit</SelectItem>
              <SelectItem value="not_legit">❌ Not Legit</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <LeadSourceSelector
            category="client"
            value={form.lead_source}
            detail={form.lead_source_detail}
            onChange={(patch) => {
              Object.entries(patch).forEach(([k, v]) => onChange(k, v));
            }}
          />
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs">Pipeline Stage</Label>
          <Select value={form.pipeline_stage || pipelineStages[0]?.name || "fresh"} onValueChange={(v) => onChange("pipeline_stage", v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {pipelineStages.map((s) => (
                <SelectItem key={s.id} value={s.name}>{s.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs">Ready to Pay Agency Fees?</Label>
          <Select
            value={form.ready_to_pay_status || "not_asked"}
            onValueChange={(v) => { onChange("ready_to_pay_status", v); onChange("ready_to_pay", v === "yes"); }}
          >
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="not_asked">Not Asked</SelectItem>
              <SelectItem value="yes">Yes</SelectItem>
              <SelectItem value="no">No</SelectItem>
              <SelectItem value="maybe_later">Maybe Later</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {(form.ready_to_pay_status === "yes" || form.ready_to_pay) && (
          <div className="space-y-1.5">
            <Label className="text-xs">Expected Fees (₹)</Label>
            <Input type="number" value={form.contract_offer_amount || ""} onChange={(e) => onChange("contract_offer_amount", e.target.value)} placeholder="e.g. 5000" />
          </div>
        )}

        <div className="space-y-2 sm:col-span-2">
          <Label className="text-xs">Lead Score: {form.lead_score || 0}/10</Label>
          <Slider value={[form.lead_score || 0]} min={0} max={10} step={1} onValueChange={([v]) => onChange("lead_score", v)} />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label className="text-xs">Score Note (why this score?)</Label>
          <Textarea value={form.score_note || ""} onChange={(e) => onChange("score_note", e.target.value)} rows={2} placeholder="Explain why you gave this score..." />
        </div>

        {showLostReason && (
          <div className="space-y-1.5 sm:col-span-2">
            <Label className="text-xs">Lost Reason *</Label>
            <SmartSelect fieldName="lost_reason" value={form.lost_reason || ""} onChange={(v) => onChange("lost_reason", v)} placeholder="Select reason" />
          </div>
        )}
        {showHoldReason && (
          <div className="space-y-1.5 sm:col-span-2">
            <Label className="text-xs">Hold Reason *</Label>
            <Textarea value={form.hold_reason || ""} onChange={(e) => onChange("hold_reason", e.target.value)} rows={2} placeholder="Why is this client on hold?" />
          </div>
        )}

        <div className="space-y-1.5 sm:col-span-2">
          <Label className="text-xs">Additional Notes</Label>
          <Textarea value={form.special_requirements || ""} onChange={(e) => onChange("special_requirements", e.target.value)} rows={2} placeholder="Any other notes..." />
        </div>
      </div>
    </div>
  );
}
