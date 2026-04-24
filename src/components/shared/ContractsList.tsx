import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Loader2, FileText, Download, MessageSquare, Upload, Eye, RefreshCw, ChevronDown, ChevronUp } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Link } from "react-router-dom";
import { logActivity } from "@/lib/activityLogger";
import { useServiceCategories } from "@/hooks/useServiceCategories";
import { generateContractPdf, shareContractWhatsApp } from "@/lib/contractPdf";
import ContractTimeline from "./ContractTimeline";
import RenewContractDialog from "./RenewContractDialog";
import ContractPayments from "./ContractPayments";
import { updateContractStatus } from "@/lib/contractService";

const STATUS_COLORS: Record<string, string> = {
  draft: "bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400",
  active: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  completed: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  cancelled: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  replaced: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
};

interface Props {
  clientId: string;
}

export default function ContractsList({ clientId }: Props) {
  const [contracts, setContracts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const { labelMap } = useServiceCategories();

  const fetchContracts = async () => {
    const { data } = await supabase
      .from("contracts")
      .select("*")
      .eq("client_id", clientId)
      .order("created_at", { ascending: false });

    if (data && data.length > 0) {
      const now = new Date();
      for (const c of data) {
        if (c.status === "active" && c.end_date && new Date(c.end_date) < now) {
          await supabase.from("contracts").update({ status: "completed" } as any).eq("id", c.id);
          c.status = "completed";
        }
      }
      const maidIds = [...new Set(data.map(c => c.maid_id))];
      const reqIds = [...new Set(data.map(c => c.requirement_id).filter(Boolean))];

      const [{ data: maids }, { data: clientData }] = await Promise.all([
        supabase.from("maids").select("id, name, maid_id, phone").in("id", maidIds),
        supabase.from("clients").select("id, client_name, phone").eq("id", clientId).single(),
      ]);
      const maidMap = Object.fromEntries((maids || []).map((m: any) => [m.id, m]));

      let reqMap: Record<string, any> = {};
      if (reqIds.length > 0) {
        const { data: reqs } = await supabase.from("client_requirements").select("id, service_type, work_type").in("id", reqIds);
        reqMap = Object.fromEntries((reqs || []).map((r: any) => [r.id, r]));
      }

      setContracts(data.map(c => ({ ...c, maid: maidMap[c.maid_id], requirement: reqMap[c.requirement_id] || null, client: clientData })));
    } else {
      setContracts([]);
    }
    setLoading(false);
  };

  useEffect(() => { fetchContracts(); }, [clientId]);

  if (loading) return <div className="flex justify-center py-3"><Loader2 className="h-4 w-4 animate-spin text-primary" /></div>;

  const active = contracts.filter(c => c.status === "active");
  const past = contracts.filter(c => c.status !== "active");

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-primary flex items-center gap-2">
        <FileText className="h-4 w-4" /> Contracts
      </h3>

      {contracts.length === 0 && (
        <p className="text-xs text-muted-foreground text-center py-3">No contracts yet.</p>
      )}

      {active.length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] font-semibold text-muted-foreground uppercase">Active</p>
          {active.map(c => <ContractCard key={c.id} contract={c} onRefresh={fetchContracts} labelMap={labelMap} />)}
        </div>
      )}

      {past.length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] font-semibold text-muted-foreground uppercase">Past</p>
          {past.map(c => <ContractCard key={c.id} contract={c} onRefresh={fetchContracts} labelMap={labelMap} />)}
        </div>
      )}
    </div>
  );
}

function ContractCard({ contract: c, onRefresh, labelMap }: { contract: any; onRefresh: () => void; labelMap: Record<string, string> }) {
  const { toast } = useToast();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [reopenChoice, setReopenChoice] = useState<"reopen" | "keep" | "lost">("reopen");
  const [saving, setSaving] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [renewOpen, setRenewOpen] = useState(false);
  const [showTimeline, setShowTimeline] = useState(false);

  const getDaysLeft = (endDate: string | null) => {
    if (!endDate) return null;
    return Math.ceil((new Date(endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  };

  const daysLeft = getDaysLeft(c.end_date);
  const svcLabel = c.requirement ? (labelMap[c.requirement.service_type] || c.requirement.service_type) : null;
  const isExpiringSoon = daysLeft !== null && daysLeft > 0 && daysLeft <= 30;
  const isExpired = daysLeft !== null && daysLeft <= 0;
  const isRenewalPending = (c.status === "completed" || isExpired) && !c.renewal_of;

  const updateStatus = async (status: string) => {
    if (status === "cancelled") { setCancelOpen(true); return; }
    const r = await updateContractStatus(c.id, status as any);
    if (!r.ok) { toast({ title: "Error", description: r.error, variant: "destructive" }); return; }
    toast({ title: `Contract ${status}` });
    onRefresh();
  };

  const confirmCancel = async () => {
    if (!cancelReason.trim()) { toast({ title: "Reason is required", variant: "destructive" }); return; }
    setSaving(true);
    const r = await updateContractStatus(c.id, "cancelled", {
      cancel_reason: cancelReason.trim(),
      reopenRequirement: reopenChoice === "reopen",
    });
    // If user chose 'lost', mark requirement closed/lost
    if (r.ok && reopenChoice === "lost" && c.requirement_id) {
      await supabase.from("client_requirements").update({ status: "closed", pipeline_stage: "Lost" } as any).eq("id", c.requirement_id);
    }
    setSaving(false); setCancelOpen(false); setCancelReason(""); setReopenChoice("reopen");
    if (!r.ok) { toast({ title: "Error", description: r.error, variant: "destructive" }); return; }
    toast({ title: "Contract cancelled" }); onRefresh();
  };

  const getPdfData = () => ({
    clientName: c.client?.client_name || "—",
    maidName: c.maid?.name || "—",
    service: svcLabel || "—",
    workType: c.requirement?.work_type?.replace(/_/g, " ") || "—",
    duration: c.custom_duration || `${c.contract_duration_months} months`,
    startDate: c.start_date ? new Date(c.start_date).toLocaleDateString("en-IN") : "—",
    endDate: c.end_date ? new Date(c.end_date).toLocaleDateString("en-IN") : "—",
    feeType: c.fee_type || "—",
    totalFee: c.total_fee || 0,
    feeReceived: c.fee_received || false,
    advanceTaken: c.advance_taken || false,
    advanceAmount: c.advance_amount || 0,
    replacementsAllowed: c.replacements_allowed || 3,
    trialDays: c.trial_days || 2,
    customTerms: c.custom_terms,
    paymentMode: c.payment_mode,
    transactionId: c.transaction_id,
  });

  return (
    <>
      <div className="rounded-md border p-3 space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <Link to={`/maid/${c.maid_id}`} className="text-sm font-medium text-primary hover:underline">
              {c.maid?.name || "Maid"}
            </Link>
            {c.maid?.maid_id && <Badge variant="outline" className="text-[9px] font-mono">{c.maid.maid_id}</Badge>}
            <Badge className={`text-[9px] ${STATUS_COLORS[c.status] || ""}`}>{c.status}</Badge>
            {svcLabel && <Badge variant="outline" className="text-[9px]">{svcLabel}</Badge>}
            {isExpiringSoon && <Badge className="text-[9px] bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400">⚠️ Expiring Soon</Badge>}
            {isRenewalPending && <Badge className="text-[9px] bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400">🔄 Renewal Pending</Badge>}
            {c.renewal_of && <Badge variant="outline" className="text-[9px]">Renewed</Badge>}
          </div>
          <div className="flex items-center gap-1">
            {c.status === "active" && (
              <Select value={c.status} onValueChange={v => updateStatus(v)}>
                <SelectTrigger className="h-6 w-[100px] text-[10px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            )}
            {c.status === "cancelled" && (
              <Button variant="outline" size="sm" className="h-6 text-[10px] px-2" onClick={async () => {
                await supabase.from("contracts").update({ status: "active", cancel_reason: null, cancelled_at: null } as any).eq("id", c.id);
                logActivity("client_edited", "Contract reopened", "client", c.client_id, { contract_id: c.id });
                toast({ title: "Contract reopened ✅" }); onRefresh();
              }}>🔄 Reopen</Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
          <div>
            <p className="text-[10px] text-muted-foreground">Duration</p>
            <p className="font-medium">{c.custom_duration || `${c.contract_duration_months} months`}</p>
          </div>
          {c.start_date && (
            <div>
              <p className="text-[10px] text-muted-foreground">Start</p>
              <p className="font-medium">{new Date(c.start_date).toLocaleDateString()}</p>
            </div>
          )}
          {daysLeft !== null && (
            <div>
              <p className="text-[10px] text-muted-foreground">Days Left</p>
              <p className={`font-bold ${daysLeft <= 0 ? "text-destructive" : daysLeft <= 7 ? "text-destructive" : daysLeft <= 30 ? "text-yellow-600" : "text-green-600"}`}>
                {daysLeft <= 0 ? "Expired" : daysLeft}
              </p>
            </div>
          )}
          <div>
            <p className="text-[10px] text-muted-foreground">Fee</p>
            <p className="font-medium">{c.fee_type?.replace(/_/g, " ")} {c.total_fee > 0 ? `• ₹${c.total_fee.toLocaleString()}` : ""}</p>
          </div>
          <div>
            <p className="text-[10px] text-muted-foreground">Fee Received</p>
            <p className="font-medium">{c.fee_received ? "✅ Yes" : "❌ No"}</p>
          </div>
          <div>
            <p className="text-[10px] text-muted-foreground">Trial</p>
            <p className="font-medium">{c.trial_days} days {c.trial_completed ? "✅" : "⏳"}</p>
          </div>
          <div>
            <p className="text-[10px] text-muted-foreground">Replacements</p>
            <p className="font-medium">{c.replacements_used || 0}/{c.replacements_allowed}</p>
          </div>
          {c.advance_taken && (
            <div>
              <p className="text-[10px] text-muted-foreground">Advance</p>
              <p className="font-medium">₹{c.advance_amount?.toLocaleString()}</p>
            </div>
          )}
          {c.payment_mode && (
            <div>
              <p className="text-[10px] text-muted-foreground">Payment Mode</p>
              <p className="font-medium">{c.payment_mode}</p>
            </div>
          )}
          {c.transaction_id && (
            <div>
              <p className="text-[10px] text-muted-foreground">Transaction ID</p>
              <p className="font-medium font-mono text-[10px]">{c.transaction_id}</p>
            </div>
          )}
        </div>

        {c.payment_screenshot_url && (
          <div className="flex items-center gap-2">
            <a href={c.payment_screenshot_url} target="_blank" rel="noreferrer" className="text-[10px] text-primary hover:underline flex items-center gap-1">
              <Eye className="h-3 w-3" /> View Payment Proof
            </a>
          </div>
        )}

        {c.status === "cancelled" && c.cancel_reason && (
          <div className="bg-destructive/10 rounded p-2">
            <p className="text-[10px] font-semibold text-destructive">❌ Cancel Reason</p>
            <p className="text-[10px] text-foreground">{c.cancel_reason}</p>
          </div>
        )}

        {c.custom_terms && (
          <div className="bg-muted/50 rounded p-2">
            <p className="text-[10px] font-semibold text-muted-foreground">📋 Terms</p>
            <p className="text-[10px] text-foreground whitespace-pre-line">{c.custom_terms}</p>
          </div>
        )}

        {/* Timeline Toggle */}
        <button onClick={() => setShowTimeline(!showTimeline)} className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors">
          {showTimeline ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          {showTimeline ? "Hide" : "Show"} Timeline
        </button>
        {showTimeline && <ContractTimeline contractId={c.id} contract={c} />}

        {/* Payment Ledger */}
        <ContractPayments contractId={c.id} totalFee={c.total_fee || 0} />

        {/* Action Buttons */}
        <div className="flex items-center gap-1 flex-wrap pt-1 border-t">
          <Button variant="ghost" size="sm" className="h-6 text-[10px] px-2" onClick={() => {
            const pdf = generateContractPdf(getPdfData());
            pdf.save(`contract_${c.client?.client_name || "contract"}.pdf`);
          }}>
            <Download className="h-3 w-3 mr-1" /> PDF
          </Button>
          <Button variant="ghost" size="sm" className="h-6 text-[10px] px-2" onClick={() => {
            const phone = c.client?.phone || "";
            if (!phone) { toast({ title: "No client phone", variant: "destructive" }); return; }
            shareContractWhatsApp(getPdfData(), phone);
          }}>
            <MessageSquare className="h-3 w-3 mr-1" /> WhatsApp
          </Button>
          {c.status === "active" && (
            <Button variant="ghost" size="sm" className="h-6 text-[10px] px-2" onClick={() => setPaymentOpen(true)}>
              <Upload className="h-3 w-3 mr-1" /> Payment Proof
            </Button>
          )}
          {(c.status === "completed" || isExpiringSoon) && (
            <Button variant="outline" size="sm" className="h-6 text-[10px] px-2 text-purple-600 border-purple-300" onClick={() => setRenewOpen(true)}>
              <RefreshCw className="h-3 w-3 mr-1" /> Renew
            </Button>
          )}
        </div>
      </div>

      {/* Cancel Dialog */}
      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle className="text-sm">Cancel Contract</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Reason for cancellation *</Label>
              <Input className="h-8 text-xs" placeholder="Reason..." value={cancelReason} onChange={e => setCancelReason(e.target.value)} />
            </div>
            {c.requirement_id && (
              <div className="space-y-1">
                <Label className="text-xs">What about the requirement?</Label>
                <Select value={reopenChoice} onValueChange={(v: any) => setReopenChoice(v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="reopen">🔄 Reopen — search for another maid</SelectItem>
                    <SelectItem value="keep">⏸️ Keep closed (do nothing)</SelectItem>
                    <SelectItem value="lost">❌ Mark as Lost</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={() => setCancelOpen(false)}>Back</Button>
            <Button variant="destructive" size="sm" onClick={confirmCancel} disabled={saving}>
              {saving ? "Cancelling..." : "Confirm Cancel"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Payment Proof Dialog */}
      <PaymentProofDialog contractId={c.id} open={paymentOpen} onClose={() => setPaymentOpen(false)} onSaved={onRefresh} existing={c} />

      {/* Renew Dialog */}
      <RenewContractDialog open={renewOpen} onClose={() => setRenewOpen(false)} contract={c} onCreated={onRefresh} />
    </>
  );
}

function PaymentProofDialog({ contractId, open, onClose, onSaved, existing }: {
  contractId: string; open: boolean; onClose: () => void; onSaved: () => void; existing: any;
}) {
  const { toast } = useToast();
  const [paymentMode, setPaymentMode] = useState(existing.payment_mode || "");
  const [transactionId, setTransactionId] = useState(existing.transaction_id || "");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const uploadScreenshot = async (file: File) => {
    setUploading(true);
    const path = `contracts/payment_${Date.now()}_${file.name}`;
    const { error } = await supabase.storage.from("maid-documents").upload(path, file);
    if (error) {
      toast({ title: "Upload failed", description: error.message, variant: "destructive" });
      setUploading(false);
      return;
    }
    const { data } = supabase.storage.from("maid-documents").getPublicUrl(path);
    await supabase.from("contracts").update({ payment_screenshot_url: data.publicUrl } as any).eq("id", contractId);
    toast({ title: "Screenshot uploaded ✅" });
    setUploading(false);
    onSaved();
  };

  const savePaymentInfo = async () => {
    setSaving(true);
    await supabase.from("contracts").update({
      payment_mode: paymentMode || null,
      transaction_id: transactionId || null,
    } as any).eq("id", contractId);
    setSaving(false);
    toast({ title: "Payment info saved ✅" });
    onSaved();
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle className="text-sm">💳 Payment Proof</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label className="text-xs">Payment Mode</Label>
            <Select value={paymentMode} onValueChange={setPaymentMode}>
              <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="upi">UPI</SelectItem>
                <SelectItem value="cash">Cash</SelectItem>
                <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                <SelectItem value="cheque">Cheque</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Transaction ID</Label>
            <Input className="h-8 text-xs" placeholder="Reference number..." value={transactionId} onChange={e => setTransactionId(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Upload Screenshot</Label>
            <Input type="file" accept=".jpg,.jpeg,.png,.pdf" className="text-xs" disabled={uploading}
              onChange={e => { const f = e.target.files?.[0]; if (f) uploadScreenshot(f); }} />
            {uploading && <p className="text-[10px] text-muted-foreground">Uploading...</p>}
          </div>
          {existing.payment_screenshot_url && (
            <a href={existing.payment_screenshot_url} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline">
              View existing screenshot
            </a>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" size="sm" onClick={onClose}>Close</Button>
          <Button size="sm" onClick={savePaymentInfo} disabled={saving}>
            {saving ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
