import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Loader2, User, Calendar, ChevronDown, ChevronUp } from "lucide-react";

interface ShareRecord {
  id: string;
  maid_id: string;
  client_id: string;
  shared_by: string;
  status: string;
  notes: string | null;
  created_at: string;
  trial_scheduled: boolean;
  trial_days: number | null;
  trial_start_date: string | null;
  trial_end_date: string | null;
  trial_status: string | null;
  trial_notes: string | null;
  hired_as: string | null;
  rejection_reason: string | null;
  status_reason: string | null;
  status_history: any[];
  maid?: { name: string; maid_id: string | null; work_area: string };
  client?: { client_name: string; phone: string; location: string };
}

interface Props {
  entityType: "client" | "maid";
  entityId: string;
}

const STATUS_COLORS: Record<string, string> = {
  shared: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  shortlisted: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
  trial: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
  hired: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  rejected: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
};

const STATUSES = [
  { value: "shared", label: "📤 Shared" },
  { value: "shortlisted", label: "⭐ Shortlisted" },
  { value: "trial", label: "🧪 Trial" },
  { value: "hired", label: "✅ Hired" },
  { value: "rejected", label: "❌ Rejected" },
];

export default function SharePipelineView({ entityType, entityId }: Props) {
  const [shares, setShares] = useState<ShareRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { toast } = useToast();
  const navigate = useNavigate();

  // Status change dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pendingShare, setPendingShare] = useState<ShareRecord | null>(null);
  const [pendingStatus, setPendingStatus] = useState("");
  const [statusReason, setStatusReason] = useState("");
  // Trial fields
  const [trialDays, setTrialDays] = useState("3");
  const [trialStartDate, setTrialStartDate] = useState(new Date().toISOString().split("T")[0]);
  const [trialNotes, setTrialNotes] = useState("");
  // Hire fields
  const [hiredAs, setHiredAs] = useState<"replacement" | "new_contract">("new_contract");
  // Rejection fields
  const [rejectionReason, setRejectionReason] = useState("");

  const fetchShares = async () => {
    const { data } = await supabase
      .from("profile_shares")
      .select("*")
      .eq(entityType === "client" ? "client_id" : "maid_id", entityId)
      .order("created_at", { ascending: false });

    if (data && data.length > 0) {
      const ids = data.map((s: any) => entityType === "client" ? s.maid_id : s.client_id);
      if (entityType === "client") {
        const { data: maids } = await supabase.from("maids").select("id, name, maid_id, work_area").in("id", ids);
        const maidMap = Object.fromEntries((maids || []).map((m) => [m.id, m]));
        setShares(data.map((s: any) => ({ ...s, status_history: s.status_history || [], maid: maidMap[s.maid_id] })));
      } else {
        const { data: clients } = await supabase.from("clients").select("id, client_name, phone, location").in("id", ids);
        const clientMap = Object.fromEntries((clients || []).map((c) => [c.id, c]));
        setShares(data.map((s: any) => ({ ...s, status_history: s.status_history || [], client: clientMap[s.client_id] })));
      }
    } else {
      setShares([]);
    }
    setLoading(false);
  };

  useEffect(() => { fetchShares(); }, [entityId]);

  const openStatusDialog = (share: ShareRecord, newStatus: string) => {
    setPendingShare(share);
    setPendingStatus(newStatus);
    setStatusReason("");
    setRejectionReason("");
    setTrialDays("3");
    setTrialStartDate(new Date().toISOString().split("T")[0]);
    setTrialNotes("");
    setHiredAs("new_contract");
    setDialogOpen(true);
  };

  const confirmStatusChange = async () => {
    if (!pendingShare || !pendingStatus) return;
    if (!statusReason.trim()) {
      toast({ title: "Please enter a reason", variant: "destructive" });
      return;
    }

    const history = [...(pendingShare.status_history || []), {
      from: pendingShare.status,
      to: pendingStatus,
      reason: statusReason,
      at: new Date().toISOString(),
    }];

    const update: any = {
      status: pendingStatus,
      status_reason: statusReason,
      status_history: history,
      updated_at: new Date().toISOString(),
    };

    if (pendingStatus === "trial") {
      const days = parseInt(trialDays) || 3;
      const start = trialStartDate;
      const end = new Date(start);
      end.setDate(end.getDate() + days);
      update.trial_scheduled = true;
      update.trial_days = days;
      update.trial_start_date = start;
      update.trial_end_date = end.toISOString().split("T")[0];
      update.trial_status = "scheduled";
      update.trial_notes = trialNotes || null;
    }

    if (pendingStatus === "rejected") {
      update.rejection_reason = rejectionReason || statusReason;
    }

    if (pendingStatus === "hired") {
      update.hired_as = hiredAs;
    }

    const { error } = await supabase.from("profile_shares").update(update).eq("id", pendingShare.id);
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }

    // Handle hire flow
    if (pendingStatus === "hired" && hiredAs === "replacement") {
      // Add replacement record
      await supabase.from("client_replacements").insert({
        client_id: pendingShare.client_id,
        new_maid_id: pendingShare.maid_id,
        reason: statusReason,
        share_id: pendingShare.id,
      });
      // Increment replacements_used
      await supabase.rpc("is_admin", { _user_id: "00000000-0000-0000-0000-000000000000" }).then(() => {});
      const { data: clientData } = await supabase.from("clients").select("replacements_used").eq("id", pendingShare.client_id).maybeSingle();
      if (clientData) {
        await supabase.from("clients").update({ replacements_used: (clientData.replacements_used || 0) + 1 }).eq("id", pendingShare.client_id);
      }
      toast({ title: "Hired as replacement ✅" });
    } else if (pendingStatus === "hired" && hiredAs === "new_contract") {
      toast({ title: "Hired! Redirecting to enrollment..." });
      // Navigate to client profile to set enrollment
      setTimeout(() => navigate(`/client/${pendingShare.client_id}`), 500);
    } else {
      toast({ title: `Status → ${pendingStatus}` });
    }

    setDialogOpen(false);
    setPendingShare(null);
    fetchShares();
  };

  if (loading) return <div className="flex justify-center py-4"><Loader2 className="h-4 w-4 animate-spin text-primary" /></div>;

  const title = entityType === "client" ? "📋 Shared Profiles" : "📤 Shared With Clients";

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-primary">{title}</h3>

      {shares.length === 0 && (
        <p className="text-xs text-muted-foreground text-center py-3">No profiles shared yet.</p>
      )}

      {shares.map((share) => {
        const displayName = entityType === "client" ? share.maid?.name : share.client?.client_name;
        const displayId = entityType === "client" ? share.maid?.maid_id : null;
        const displayLocation = entityType === "client" ? share.maid?.work_area : share.client?.location;
        const isExpanded = expandedId === share.id;

        return (
          <Card key={share.id}>
            <CardContent className="p-3">
              {/* Header row */}
              <div className="flex items-center justify-between gap-2">
                <button className="flex-1 min-w-0 text-left" onClick={() => setExpandedId(isExpanded ? null : share.id)}>
                  <div className="flex items-center gap-2 flex-wrap">
                    <User className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-sm font-medium">{displayName || "Unknown"}</span>
                    {displayId && <Badge variant="outline" className="text-[9px] font-mono">{displayId}</Badge>}
                    <Badge className={`text-[9px] ${STATUS_COLORS[share.status] || ""}`}>{share.status}</Badge>
                    {share.hired_as && <Badge variant="outline" className="text-[9px]">{share.hired_as === "replacement" ? "🔄 Replacement" : "📄 New Contract"}</Badge>}
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                    {displayLocation && <span>{displayLocation}</span>}
                    <span className="flex items-center gap-1"><Calendar className="h-3 w-3" /> {new Date(share.created_at).toLocaleDateString()}</span>
                    {share.trial_scheduled && share.trial_status && (
                      <Badge variant="outline" className="text-[9px]">🧪 Trial: {share.trial_status}</Badge>
                    )}
                  </div>
                </button>
                <div className="flex items-center gap-1">
                  <Select value={share.status} onValueChange={(v) => openStatusDialog(share, v)}>
                    <SelectTrigger className="h-7 w-[110px] text-[10px]"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {STATUSES.map((s) => (
                        <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => setExpandedId(isExpanded ? null : share.id)}>
                    {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  </Button>
                </div>
              </div>

              {/* Expanded details */}
              {isExpanded && (
                <div className="mt-3 border-t pt-3 space-y-2">
                  {/* Trial info */}
                  {share.trial_scheduled && (
                    <div className="rounded-md bg-muted/50 p-2 space-y-1">
                      <p className="text-[10px] font-semibold text-primary">🧪 Trial Details</p>
                      <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                        <div><span className="text-muted-foreground">Days:</span> {share.trial_days}</div>
                        <div><span className="text-muted-foreground">Start:</span> {share.trial_start_date ? new Date(share.trial_start_date).toLocaleDateString() : "—"}</div>
                        <div><span className="text-muted-foreground">End:</span> {share.trial_end_date ? new Date(share.trial_end_date).toLocaleDateString() : "—"}</div>
                        <div><span className="text-muted-foreground">Status:</span> {share.trial_status || "—"}</div>
                      </div>
                      {share.trial_notes && <p className="text-[10px] text-muted-foreground">{share.trial_notes}</p>}
                    </div>
                  )}

                  {/* Rejection reason */}
                  {share.status === "rejected" && share.rejection_reason && (
                    <div className="rounded-md bg-red-50 dark:bg-red-900/20 p-2">
                      <p className="text-[10px] font-semibold text-destructive">❌ Rejection Reason</p>
                      <p className="text-xs text-foreground">{share.rejection_reason}</p>
                    </div>
                  )}

                  {/* Last status reason */}
                  {share.status_reason && (
                    <div className="text-xs">
                      <span className="text-muted-foreground">Last reason:</span> {share.status_reason}
                    </div>
                  )}

                  {/* Status history */}
                  {(share.status_history || []).length > 0 && (
                    <div className="space-y-1">
                      <p className="text-[10px] font-semibold text-muted-foreground">📜 Status History</p>
                      {(share.status_history || []).map((h: any, i: number) => (
                        <div key={i} className="flex items-center gap-2 text-[10px] text-muted-foreground">
                          <span className="font-mono">{new Date(h.at).toLocaleDateString()}</span>
                          <Badge variant="outline" className="text-[8px]">{h.from} → {h.to}</Badge>
                          <span className="truncate">{h.reason}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}

      {/* Status Change Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm">
              Change Status → {STATUSES.find((s) => s.value === pendingStatus)?.label}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Reason for this change *</Label>
              <Textarea className="text-xs" rows={2} value={statusReason} onChange={(e) => setStatusReason(e.target.value)} placeholder="Why are you changing the status?" />
            </div>

            {/* Trial fields */}
            {pendingStatus === "trial" && (
              <div className="space-y-2 rounded-md border p-3">
                <p className="text-xs font-semibold text-primary">🧪 Trial Details</p>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Trial Days</Label>
                    <Input type="number" className="h-8 text-xs" min="1" max="30" value={trialDays} onChange={(e) => setTrialDays(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Start Date</Label>
                    <Input type="date" className="h-8 text-xs" value={trialStartDate} onChange={(e) => setTrialStartDate(e.target.value)} />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Trial Notes</Label>
                  <Textarea className="text-xs" rows={2} value={trialNotes} onChange={(e) => setTrialNotes(e.target.value)} placeholder="Instructions for the trial..." />
                </div>
              </div>
            )}

            {/* Hired fields */}
            {pendingStatus === "hired" && (
              <div className="space-y-2 rounded-md border p-3">
                <p className="text-xs font-semibold text-primary">✅ Hire Type</p>
                <div className="flex gap-2">
                  <Button
                    type="button" size="sm" variant={hiredAs === "new_contract" ? "default" : "outline"}
                    onClick={() => setHiredAs("new_contract")} className="flex-1 text-xs"
                  >📄 New Contract</Button>
                  <Button
                    type="button" size="sm" variant={hiredAs === "replacement" ? "default" : "outline"}
                    onClick={() => setHiredAs("replacement")} className="flex-1 text-xs"
                  >🔄 Replacement</Button>
                </div>
                <p className="text-[10px] text-muted-foreground">
                  {hiredAs === "replacement"
                    ? "Will add to replacement tracker and increment replacements used."
                    : "Will redirect to enrollment section to set up contract details."}
                </p>
              </div>
            )}

            {/* Rejection reason */}
            {pendingStatus === "rejected" && (
              <div className="space-y-1">
                <Label className="text-xs">Rejection Reason</Label>
                <Textarea className="text-xs" rows={2} value={rejectionReason} onChange={(e) => setRejectionReason(e.target.value)} placeholder="Specific reason for rejection..." />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={confirmStatusChange}>Confirm</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
