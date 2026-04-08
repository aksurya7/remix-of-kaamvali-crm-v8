import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import SmartSelect from "@/components/SmartSelect";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface Props {
  form: Record<string, any>;
  onChange: (k: string, v: any) => void;
  clientId: string | null;
}

export default function Step5Contract({ form, onChange, clientId }: Props) {
  const { toast } = useToast();
  const isEnrolled = form.enrolled_status === "enrolled";

  const daysLeft = form.contract_end_date
    ? Math.max(0, Math.ceil((new Date(form.contract_end_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : null;

  const uploadFile = async (field: string, file: File) => {
    const path = `contracts/client_${Date.now()}_${file.name}`;
    const { error } = await supabase.storage.from("maid-documents").upload(path, file);
    if (!error) {
      const { data } = supabase.storage.from("maid-documents").getPublicUrl(path);
      onChange(field, data.publicUrl);
      toast({ title: "File uploaded ✅" });
    } else {
      toast({ title: "Upload failed", description: error.message, variant: "destructive" });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-lg">📄</span>
        <h3 className="text-sm font-semibold text-foreground">Contract & Personal Dates</h3>
      </div>

      {/* Personal Dates - DOB & Anniversary */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label className="text-xs">🎂 Date of Birth</Label>
          <Input type="date" value={form.date_of_birth || ""} onChange={(e) => onChange("date_of_birth", e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">💍 Marriage Anniversary</Label>
          <Input type="date" value={form.marriage_anniversary || ""} onChange={(e) => onChange("marriage_anniversary", e.target.value)} />
        </div>
      </div>

      <hr className="border-border" />

      <div className="space-y-1.5">
        <Label className="text-xs">Enrollment Status</Label>
        <Select value={form.enrolled_status || "not_enrolled"} onValueChange={(v) => onChange("enrolled_status", v)}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="not_enrolled">Not Enrolled</SelectItem>
            <SelectItem value="enrolled">Enrolled</SelectItem>
            <SelectItem value="old_followup">Old Follow-up</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {!isEnrolled && (
        <div className="rounded-md bg-muted p-4 text-center">
          <p className="text-sm text-muted-foreground">Set enrollment to "Enrolled" to unlock contract fields.</p>
          <p className="text-xs text-muted-foreground mt-1">You can skip this step and come back later via Edit.</p>
        </div>
      )}

      {isEnrolled && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label className="text-xs">Contract Start Date</Label>
            <Input type="date" value={form.contract_start_date || ""} onChange={(e) => onChange("contract_start_date", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Contract End Date</Label>
            <Input type="date" value={form.contract_end_date || ""} onChange={(e) => onChange("contract_end_date", e.target.value)} />
          </div>

          {daysLeft !== null && (
            <div className="sm:col-span-2 rounded-md bg-muted p-3 text-center">
              <p className="text-xs text-muted-foreground">Days Left</p>
              <p className={`text-2xl font-bold ${daysLeft <= 7 ? "text-destructive" : daysLeft <= 30 ? "text-yellow-600" : "text-green-600"}`}>
                {daysLeft}
              </p>
            </div>
          )}

          <div className="space-y-1.5">
            <Label className="text-xs">Payment Mode</Label>
            <SmartSelect fieldName="payment_mode" value={form.payment_mode || ""} onChange={(v) => onChange("payment_mode", v)} placeholder="Select" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Payment Details</Label>
            <Input value={form.payment_details || ""} onChange={(e) => onChange("payment_details", e.target.value)} placeholder="Transaction ID, reference..." />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Contract Document</Label>
            <Input type="file" accept=".pdf,.jpg,.png,.jpeg" onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) uploadFile("contract_document_url", file);
            }} />
            {form.contract_document_url && <a href={form.contract_document_url} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline">View document</a>}
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Payment Screenshot</Label>
            <Input type="file" accept=".jpg,.png,.jpeg,.pdf" onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) uploadFile("payment_screenshot_url", file);
            }} />
            {form.payment_screenshot_url && <a href={form.payment_screenshot_url} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline">View screenshot</a>}
          </div>
        </div>
      )}
    </div>
  );
}
