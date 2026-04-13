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
import { Loader2, User, Calendar, ChevronDown, ChevronUp, Phone, MessageCircle, Eye, StickyNote, Link2 } from "lucide-react";
import { Link } from "react-router-dom";
import CreateContractDialog from "@/components/shared/CreateContractDialog";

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
  maid?: { id: string; name: string; maid_id: string | null; work_area: string; phone: string };
  client?: { id: string; client_name: string; phone: string; location: string };
}

interface GroupedMaid {
  maidId: string;
  maidName: string;
  maidCode: string | null;
  maidLocation: string;
  maidPhone: string;
  clientId?: string;
  clientName?: string;
  clientPhone?: string;
  clientLocation?: string;
  shares: ShareRecord[];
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
  const [groups, setGroups] = useState<GroupedMaid[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedGroup, setExpandedGroup] = useState<string | null>(null);
  const { toast } = useToast();
  const navigate = useNavigate();

  // Status change dialog
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pendingShare, setPendingShare] = useState<ShareRecord | null>(null);
  const [pendingStatus, setPendingStatus] = useState("");
  const [statusReason, setStatusReason] = useState("");
  const [trialDays, setTrialDays] = useState("3");
  const [trialStartDate, setTrialStartDate] = useState(new Date().toISOString().split("T")[0]);
  const [trialNotes, setTrialNotes] = useState("");
  const [hiredAs, setHiredAs] = useState<"replacement" | "new_contract">("new_contract");
  const [rejectionReason, setRejectionReason] = useState("");

  // Note dialog
  const [noteDialogOpen, setNoteDialogOpen] = useState(false);
  const [noteShareId, setNoteShareId] = useState("");
  const [noteText, setNoteText] = useState("");
  const [noteExisting, setNoteExisting] = useState("");

  // Contract dialog
  const [contractOpen, setContractOpen] = useState(false);
  const [contractClientId, setContractClientId] = useState("");
  const [contractMaidId, setContractMaidId] = useState("");
  const [contractShareId, setContractShareId] = useState("");

  const fetchShares = async () => {
    const { data } = await supabase
      .from("profile_shares")
      .select("*")
      .eq(entityType === "client" ? "client_id" : "maid_id", entityId)
      .order("created_at", { ascending: false });

    if (!data || data.length === 0) { setGroups([]); setLoading(false); return; }

    const ids = data.map((s: any) => entityType === "client" ? s.maid_id : s.client_id);
    const uniqueIds = [...new Set(ids)];

    if (entityType === "client") {
      const { data: maids } = await supabase.from("maids").select("id, name, maid_id, work_area, phone").in("id", uniqueIds);
      const maidMap = Object.fromEntries((maids || []).map((m) => [m.id, m]));

      // Group by maid
      const groupMap = new Map<string, GroupedMaid>();
      data.forEach((s: any) => {
        const m = maidMap[s.maid_id];
        if (!groupMap.has(s.maid_id)) {
          groupMap.set(s.maid_id, {
            maidId: s.maid_id,
            maidName: m?.name || "Unknown",
            maidCode: m?.maid_id || null,
            maidLocation: m?.work_area || "",
            maidPhone: m?.phone || "",
            shares: [],
          });
        }
        groupMap.get(s.maid_id)!.shares.push({ ...s, status_history: s.status_history || [], maid: m });
      });
      setGroups(Array.from(groupMap.values()));
    } else {
      const { data: clients } = await supabase.from("clients").select("id, client_name, phone, location").in("id", uniqueIds);
      const clientMap = Object.fromEntries((clients || []).map((c) => [c.id, c]));

      const groupMap = new Map<string, GroupedMaid>();
      data.forEach((s: any) => {
        const c = clientMap[s.client_id];
        if (!groupMap.has(s.client_id)) {
          groupMap.set(s.client_id, {
            maidId: s.client_id,
            maidName: c?.client_name || "Unknown",
            maidCode: null,
            maidLocation: c?.location || "",
            maidPhone: c?.phone || "",
            clientId: c?.id,
            clientName: c?.client_name,
            clientPhone: c?.phone,
            clientLocation: c?.location,
            shares: [],
          });
        }
        groupMap.get(s.client_id)!.shares.push({ ...s, status_history: s.status_history || [], client: c });
      });
      setGroups(Array.from(groupMap.values()));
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
      from: pendingShare.status, to: pendingStatus,
      reason: statusReason, at: new Date().toISOString(),
    }];

    const update: any = {
      status: pendingStatus, status_reason: statusReason,
      status_history: history, updated_at: new Date().toISOString(),
    };

    if (pendingStatus === "trial") {
      const days = parseInt(trialDays) || 3;
      const end = new Date(trialStartDate);
      end.setDate(end.getDate() + days);
      update.trial_scheduled = true;
      update.trial_days = days;
      update.trial_start_date = trialStartDate;
      update.trial_end_date = end.toISOString().split("T")[0];
      update.trial_status = "scheduled";
      update.trial_notes = trialNotes || null;
    }
    if (pendingStatus === "rejected") update.rejection_reason = rejectionReason || statusReason;
    if (pendingStatus === "hired") update.hired_as = hiredAs;

    const { error } = await supabase.from("profile_shares").update(update).eq("id", pendingShare.id);
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }

    if (pendingStatus === "hired" && hiredAs === "replacement") {
      await supabase.from("client_replacements").insert({
        client_id: pendingShare.client_id, new_maid_id: pendingShare.maid_id,
        reason: statusReason, share_id: pendingShare.id,
      });
      const { data: clientData } = await supabase.from("clients").select("replacements_used").eq("id", pendingShare.client_id).maybeSingle();
      if (clientData) {
        await supabase.from("clients").update({ replacements_used: (clientData.replacements_used || 0) + 1 }).eq("id", pendingShare.client_id);
      }
      toast({ title: "Hired as replacement ✅" });
    } else if (pendingStatus === "hired" && hiredAs === "new_contract") {
      // Open contract creation dialog
      setContractClientId(pendingShare.client_id);
      setContractMaidId(pendingShare.maid_id);
      setContractShareId(pendingShare.id);
      setContractOpen(true);
      toast({ title: "Hired! Create contract below." });
    } else {
      toast({ title: `Status → ${pendingStatus}` });
    }

    setDialogOpen(false);
    setPendingShare(null);
    fetchShares();
  };

  const openNoteDialog = (share: ShareRecord) => {
    setNoteShareId(share.id);
    setNoteExisting(share.notes || "");
    setNoteText("");
    setNoteDialogOpen(true);
  };

  const saveNote = async () => {
    if (!noteText.trim()) { toast({ title: "Enter a note", variant: "destructive" }); return; }
    const timestamp = new Date().toLocaleString();
    const updated = noteExisting
      ? `${noteExisting}\n[${timestamp}] ${noteText}`
      : `[${timestamp}] ${noteText}`;
    await supabase.from("profile_shares").update({ notes: updated }).eq("id", noteShareId);
    toast({ title: "Note saved ✅" });
    setNoteDialogOpen(false);
    fetchShares();
  };

  if (loading) return <div className="flex justify-center py-4"><Loader2 className="h-4 w-4 animate-spin text-primary" /></div>;

  const title = entityType === "client" ? "📋 Shared Profiles" : "📤 Shared With Clients";

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-primary">{title}</h3>

      {groups.length === 0 && (
        <p className="text-xs text-muted-foreground text-center py-3">No profiles shared yet.</p>
      )}

      {groups.map((group) => {
        const isExpanded = expandedGroup === group.maidId;
        const latestStatus = group.shares[0]?.status || "shared";
        const profileLink = entityType === "client" ? `/maid/${group.maidId}` : `/client/${group.maidId}`;

        return (
          <Card key={group.maidId}>
            <CardContent className="p-3">
              {/* Grouped header */}
              <div className="flex items-center justify-between gap-2">
                <button className="flex-1 min-w-0 text-left" onClick={() => setExpandedGroup(isExpanded ? null : group.maidId)}>
                  <div className="flex items-center gap-2 flex-wrap">
                    <User className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-sm font-medium">{group.maidName}</span>
                    {group.maidCode && <Badge variant="outline" className="text-[9px] font-mono">{group.maidCode}</Badge>}
                    <Badge className={`text-[9px] ${STATUS_COLORS[latestStatus] || ""}`}>{latestStatus}</Badge>
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                    {group.maidLocation && <span>{group.maidLocation}</span>}
                    <span>{group.shares.length} event{group.shares.length !== 1 ? "s" : ""}</span>
                  </div>
                </button>
                <div className="flex items-center gap-1">
                  {/* Quick actions */}
                  <Link to={profileLink}>
                    <Button variant="ghost" size="icon" className="h-7 w-7" title="View Profile"><Eye className="h-3.5 w-3.5" /></Button>
                  </Link>
                  {group.maidPhone && (
                    <>
                      <Button variant="ghost" size="icon" className="h-7 w-7" title="Call" onClick={() => window.open(`tel:${group.maidPhone}`)}>
                        <Phone className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7" title="WhatsApp" onClick={() => window.open(`https://wa.me/91${group.maidPhone.replace(/\D/g, "")}`, "_blank")}>
                        <MessageCircle className="h-3.5 w-3.5" />
                      </Button>
                    </>
                  )}
                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => setExpandedGroup(isExpanded ? null : group.maidId)}>
                    {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  </Button>
                </div>
              </div>

              {/* Expanded: timeline of events */}
              {isExpanded && (
                <div className="mt-3 border-t pt-3 space-y-2">
                  {group.shares.map((share) => (
                    <div key={share.id} className="rounded-md border p-2 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge className={`text-[9px] ${STATUS_COLORS[share.status] || ""}`}>{share.status}</Badge>
                          <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                            <Calendar className="h-3 w-3" /> {new Date(share.created_at).toLocaleDateString()}
                          </span>
                          {share.hired_as && <Badge variant="outline" className="text-[9px]">{share.hired_as === "replacement" ? "🔄 Replacement" : "📄 New Contract"}</Badge>}
                        </div>
                        <div className="flex items-center gap-1">
                          <Button variant="ghost" size="icon" className="h-6 w-6" title="Add Note" onClick={() => openNoteDialog(share)}>
                            <StickyNote className="h-3 w-3" />
                          </Button>
                          <Select value={share.status} onValueChange={(v) => openStatusDialog(share, v)}>
                            <SelectTrigger className="h-6 w-[90px] text-[10px]"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {STATUSES.map((s) => (
                                <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      {share.status_reason && (
                        <p className="text-[10px] text-muted-foreground">Reason: {share.status_reason}</p>
                      )}

                      {share.notes && (
                        <div className="bg-muted/50 rounded p-1.5">
                          <p className="text-[10px] font-semibold text-muted-foreground">📝 Notes</p>
                          <p className="text-[10px] text-foreground whitespace-pre-line">{share.notes}</p>
                        </div>
                      )}

                      {share.trial_scheduled && (
                        <div className="bg-muted/50 rounded p-1.5">
                          <p className="text-[10px] font-semibold text-muted-foreground">🧪 Trial</p>
                          <div className="flex gap-3 text-[10px]">
                            <span>Days: {share.trial_days}</span>
                            <span>Start: {share.trial_start_date ? new Date(share.trial_start_date).toLocaleDateString() : "—"}</span>
                            <span>Status: {share.trial_status || "—"}</span>
                          </div>
                        </div>
                      )}

                      {share.status === "rejected" && share.rejection_reason && (
                        <p className="text-[10px] text-destructive">❌ {share.rejection_reason}</p>
                      )}
                    </div>
                  ))}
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
              <Label className="text-xs">Reason *</Label>
              <Textarea className="text-xs" rows={2} value={statusReason} onChange={(e) => setStatusReason(e.target.value)} placeholder="Why are you changing the status?" />
            </div>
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
                  <Textarea className="text-xs" rows={2} value={trialNotes} onChange={(e) => setTrialNotes(e.target.value)} />
                </div>
              </div>
            )}
            {pendingStatus === "hired" && (
              <div className="space-y-2 rounded-md border p-3">
                <p className="text-xs font-semibold text-primary">✅ Hire Type</p>
                <div className="flex gap-2">
                  <Button type="button" size="sm" variant={hiredAs === "new_contract" ? "default" : "outline"} onClick={() => setHiredAs("new_contract")} className="flex-1 text-xs">📄 New Contract</Button>
                  <Button type="button" size="sm" variant={hiredAs === "replacement" ? "default" : "outline"} onClick={() => setHiredAs("replacement")} className="flex-1 text-xs">🔄 Replacement</Button>
                </div>
              </div>
            )}
            {pendingStatus === "rejected" && (
              <div className="space-y-1">
                <Label className="text-xs">Rejection Reason</Label>
                <Textarea className="text-xs" rows={2} value={rejectionReason} onChange={(e) => setRejectionReason(e.target.value)} />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={confirmStatusChange}>Confirm</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Note Dialog */}
      <Dialog open={noteDialogOpen} onOpenChange={setNoteDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm">📝 Add Note</DialogTitle>
          </DialogHeader>
          {noteExisting && (
            <div className="bg-muted/50 rounded p-2 max-h-32 overflow-y-auto">
              <p className="text-[10px] font-semibold text-muted-foreground mb-1">Previous Notes</p>
              <p className="text-xs whitespace-pre-line">{noteExisting}</p>
            </div>
          )}
          <Textarea placeholder="Enter your note..." value={noteText} onChange={(e) => setNoteText(e.target.value)} rows={3} className="text-sm" />
          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={() => setNoteDialogOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={saveNote}>Save Note</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Contract Creation Dialog */}
      {contractOpen && (
        <CreateContractDialog
          open={contractOpen}
          onClose={() => setContractOpen(false)}
          clientId={contractClientId}
          maidId={contractMaidId}
          shareId={contractShareId}
          onCreated={fetchShares}
        />
      )}
    </div>
  );
}
