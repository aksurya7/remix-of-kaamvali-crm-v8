import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Loader2, FileText } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Link } from "react-router-dom";
import { logActivity } from "@/lib/activityLogger";
import { useServiceCategories } from "@/hooks/useServiceCategories";

const STATUS_COLORS: Record<string, string> = {
  active: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  completed: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  cancelled: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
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
      // Auto-complete expired contracts
      const now = new Date();
      for (const c of data) {
        if (c.status === "active" && c.end_date && new Date(c.end_date) < now) {
          await supabase.from("contracts").update({ status: "completed" } as any).eq("id", c.id);
          c.status = "completed";
        }
      }
      const maidIds = [...new Set(data.map(c => c.maid_id))];
      const reqIds = [...new Set(data.map(c => c.requirement_id).filter(Boolean))];
      
      const { data: maids } = await supabase.from("maids").select("id, name, maid_id").in("id", maidIds);
      const maidMap = Object.fromEntries((maids || []).map((m: any) => [m.id, m]));
      
      let reqMap: Record<string, any> = {};
      if (reqIds.length > 0) {
        const { data: reqs } = await supabase.from("client_requirements").select("id, service_type, work_type").in("id", reqIds);
        reqMap = Object.fromEntries((reqs || []).map((r: any) => [r.id, r]));
      }

      setContracts(data.map(c => ({ ...c, maid: maidMap[c.maid_id], requirement: reqMap[c.requirement_id] || null })));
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
  const [saving, setSaving] = useState(false);

  const getDaysLeft = (endDate: string | null) => {
    if (!endDate) return null;
    return Math.max(0, Math.ceil((new Date(endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)));
  };

  const daysLeft = getDaysLeft(c.end_date);
  const svcLabel = c.requirement ? (labelMap[c.requirement.service_type] || c.requirement.service_type) : null;

  const updateStatus = async (status: string) => {
    if (status === "cancelled") {
      setCancelOpen(true);
      return;
    }
    await supabase.from("contracts").update({ status } as any).eq("id", c.id);
    logActivity("client_edited", `Contract status changed to ${status}`, "client", c.client_id, { contract_id: c.id, new_status: status });
    toast({ title: `Contract ${status}` });
    onRefresh();
  };

  const confirmCancel = async () => {
    if (!cancelReason.trim()) { toast({ title: "Reason is required", variant: "destructive" }); return; }
    setSaving(true);
    await supabase.from("contracts").update({
      status: "cancelled",
      cancel_reason: cancelReason.trim(),
      cancelled_at: new Date().toISOString(),
    } as any).eq("id", c.id);
    logActivity("client_edited", `Contract cancelled: ${cancelReason.trim()}`, "client", c.client_id, { contract_id: c.id });
    setSaving(false);
    setCancelOpen(false);
    setCancelReason("");
    toast({ title: "Contract cancelled" });
    onRefresh();
  };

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
          </div>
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
              toast({ title: "Contract reopened ✅" });
              onRefresh();
            }}>
              🔄 Reopen
            </Button>
          )}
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
              <p className={`font-bold ${daysLeft <= 7 ? "text-destructive" : daysLeft <= 30 ? "text-yellow-600" : "text-green-600"}`}>
                {daysLeft}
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
        </div>

        {c.status === "cancelled" && c.cancel_reason && (
          <div className="bg-destructive/10 rounded p-2">
            <p className="text-[10px] font-semibold text-destructive">❌ Cancel Reason</p>
            <p className="text-[10px] text-foreground">{c.cancel_reason}</p>
          </div>
        )}

        {c.custom_terms && (
          <div className="bg-muted/50 rounded p-2">
            <p className="text-[10px] font-semibold text-muted-foreground">📋 Terms</p>
            <p className="text-[10px] text-foreground">{c.custom_terms}</p>
          </div>
        )}
      </div>

      {/* Cancel Reason Dialog */}
      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle className="text-sm">Cancel Contract</DialogTitle></DialogHeader>
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">Please provide a reason for cancellation:</p>
            <Input className="h-8 text-xs" placeholder="Reason..." value={cancelReason} onChange={e => setCancelReason(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={() => setCancelOpen(false)}>Back</Button>
            <Button variant="destructive" size="sm" onClick={confirmCancel} disabled={saving}>
              {saving ? "Cancelling..." : "Confirm Cancel"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
