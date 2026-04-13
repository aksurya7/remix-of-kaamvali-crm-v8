import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Loader2, Plus, Search, ChevronRight, Clock, ArrowRight, User, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { format, differenceInDays } from "date-fns";
import { cn } from "@/lib/utils";
import { logActivity } from "@/lib/activityLogger";

const REASONS = ["Maid left", "Not satisfied", "Behavior issue", "Emergency", "Other"];
const STATUSES = ["open", "searching", "maid_assigned", "closed"];
const STATUS_LABELS: Record<string, string> = { open: "Open", searching: "Searching", maid_assigned: "Maid Assigned", closed: "Closed" };
const STATUS_COLORS: Record<string, string> = { open: "destructive", searching: "default", maid_assigned: "secondary", closed: "outline" };

export default function Replacements() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [requests, setRequests] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [maids, setMaids] = useState<any[]>([]);
  const [contracts, setContracts] = useState<any[]>([]);
  const [requirements, setRequirements] = useState<any[]>([]);

  // Filters
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Create dialog
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ client_id: "", requirement_id: "", contract_id: "", reason: "Not satisfied", priority: "normal", notes: "" });

  // Assign maid dialog
  const [showAssign, setShowAssign] = useState(false);
  const [assignReqId, setAssignReqId] = useState("");
  const [assignMaidId, setAssignMaidId] = useState("");

  // Timeline dialog
  const [showTimeline, setShowTimeline] = useState(false);
  const [timelineReq, setTimelineReq] = useState<any>(null);

  const fetchAll = async () => {
    const [rr, cl, md, ct, rq] = await Promise.all([
      supabase.from("replacement_requests").select("*").order("created_at", { ascending: false }),
      supabase.from("clients").select("id, client_name, phone").is("deleted_at", null),
      supabase.from("maids").select("id, name, phone, status, work_area, services").is("deleted_at", null),
      supabase.from("contracts").select("id, client_id, maid_id, status, requirement_id"),
      supabase.from("client_requirements").select("id, client_id, service_type, assigned_maid_id, pipeline_stage"),
    ]);
    setRequests(rr.data || []);
    setClients(cl.data || []);
    setMaids(md.data || []);
    setContracts(ct.data || []);
    setRequirements(rq.data || []);
    setLoading(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const clientMap = useMemo(() => Object.fromEntries(clients.map(c => [c.id, c])), [clients]);
  const maidMap = useMemo(() => Object.fromEntries(maids.map(m => [m.id, m])), [maids]);

  // Auto-load requirements & contracts for selected client
  const clientReqs = useMemo(() => requirements.filter(r => r.client_id === form.client_id), [requirements, form.client_id]);
  const clientContracts = useMemo(() => contracts.filter(c => c.client_id === form.client_id && c.status === "active"), [contracts, form.client_id]);

  const selectedReq = useMemo(() => requirements.find(r => r.id === form.requirement_id), [requirements, form.requirement_id]);
  const currentMaidId = useMemo(() => {
    if (form.contract_id) {
      const ct = contracts.find(c => c.id === form.contract_id);
      return ct?.maid_id;
    }
    return selectedReq?.assigned_maid_id;
  }, [form.contract_id, form.requirement_id, contracts, selectedReq]);

  // Auto-link contract when requirement selected
  useEffect(() => {
    if (form.requirement_id) {
      const linked = clientContracts.find(c => c.requirement_id === form.requirement_id);
      if (linked) setForm(f => ({ ...f, contract_id: linked.id }));
    }
  }, [form.requirement_id, clientContracts]);

  const handleCreate = async () => {
    if (!form.client_id || !form.reason) { toast.error("Select a client and reason"); return; }
    const timeline = [{ status: "open", at: new Date().toISOString(), note: "Request created" }];
    const { error } = await supabase.from("replacement_requests").insert({
      client_id: form.client_id,
      requirement_id: form.requirement_id || null,
      contract_id: form.contract_id || null,
      current_maid_id: currentMaidId || null,
      reason: form.reason,
      priority: form.priority,
      notes: form.notes || null,
      timeline,
    });
    if (error) { toast.error("Failed to create request"); return; }
    toast.success("Replacement request created");
    logActivity("replacement_request_created", `Replacement request for ${clientMap[form.client_id]?.client_name}`, "client", form.client_id);
    setShowCreate(false);
    setForm({ client_id: "", requirement_id: "", contract_id: "", reason: "Not satisfied", priority: "normal", notes: "" });
    fetchAll();
  };

  const handleStatusChange = async (reqId: string, newStatus: string) => {
    const req = requests.find(r => r.id === reqId);
    if (!req) return;
    const tl = Array.isArray(req.timeline) ? [...req.timeline] : [];
    tl.push({ status: newStatus, at: new Date().toISOString(), note: `Status changed to ${STATUS_LABELS[newStatus]}` });
    const { error } = await supabase.from("replacement_requests").update({ status: newStatus, timeline: tl }).eq("id", reqId);
    if (error) { toast.error("Failed to update status"); return; }
    toast.success(`Status → ${STATUS_LABELS[newStatus]}`);
    fetchAll();
  };

  const handleAssignMaid = async () => {
    if (!assignMaidId || !assignReqId) return;
    const req = requests.find(r => r.id === assignReqId);
    if (!req) return;

    const tl = Array.isArray(req.timeline) ? [...req.timeline] : [];
    tl.push({ status: "maid_assigned", at: new Date().toISOString(), note: `New maid assigned: ${maidMap[assignMaidId]?.name}` });

    // Update replacement request
    await supabase.from("replacement_requests").update({
      new_maid_id: assignMaidId,
      status: "maid_assigned",
      timeline: tl,
    }).eq("id", assignReqId);

    // Update requirement's assigned maid
    if (req.requirement_id) {
      await supabase.from("client_requirements").update({ assigned_maid_id: assignMaidId }).eq("id", req.requirement_id);
    }

    // Log replacement in client_replacements
    await supabase.from("client_replacements").insert({
      client_id: req.client_id,
      old_maid_id: req.current_maid_id,
      new_maid_id: assignMaidId,
      reason: req.reason,
      notes: req.notes,
    });

    // If contract exists, update replacements_used
    if (req.contract_id) {
      const ct = contracts.find(c => c.id === req.contract_id);
      if (ct) {
        await supabase.from("contracts").update({ replacements_used: (ct.replacements_used || 0) + 1 }).eq("id", req.contract_id);
      }
    }

    toast.success("New maid assigned successfully");
    logActivity("replacement_maid_assigned", `New maid ${maidMap[assignMaidId]?.name} assigned for ${clientMap[req.client_id]?.client_name}`, "client", req.client_id);
    setShowAssign(false);
    setAssignMaidId("");
    fetchAll();
  };

  // Filtered requests
  const filtered = useMemo(() => {
    return requests.filter(r => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (priorityFilter !== "all" && r.priority !== priorityFilter) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const cl = clientMap[r.client_id];
        const md = maidMap[r.current_maid_id];
        if (!(cl?.client_name?.toLowerCase().includes(q) || md?.name?.toLowerCase().includes(q) || r.reason?.toLowerCase().includes(q))) return false;
      }
      return true;
    });
  }, [requests, statusFilter, priorityFilter, searchQuery, clientMap, maidMap]);

  // Metrics
  const openCount = requests.filter(r => r.status === "open").length;
  const searchingCount = requests.filter(r => r.status === "searching").length;
  const closedToday = requests.filter(r => r.status === "closed" && r.updated_at && format(new Date(r.updated_at), "yyyy-MM-dd") === format(new Date(), "yyyy-MM-dd")).length;

  if (loading) return <AppLayout><div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div></AppLayout>;

  return (
    <AppLayout>
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <RefreshCw className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold text-foreground">Replacements</h2>
        </div>
        <Button size="sm" onClick={() => setShowCreate(true)}>
          <Plus className="h-4 w-4 mr-1" /> New Request
        </Button>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-3 gap-3 mb-4">
        <div className="rounded-lg border border-border bg-card p-3 text-center">
          <div className="text-2xl font-bold text-destructive">{openCount}</div>
          <div className="text-xs text-muted-foreground">Open</div>
        </div>
        <div className="rounded-lg border border-border bg-card p-3 text-center">
          <div className="text-2xl font-bold text-primary">{searchingCount}</div>
          <div className="text-xs text-muted-foreground">In Progress</div>
        </div>
        <div className="rounded-lg border border-border bg-card p-3 text-center">
          <div className="text-2xl font-bold text-muted-foreground">{closedToday}</div>
          <div className="text-xs text-muted-foreground">Closed Today</div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 mb-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search client, maid, reason..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="pl-9 h-9" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[140px] h-9"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            {STATUSES.map(s => <SelectItem key={s} value={s}>{STATUS_LABELS[s]}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={priorityFilter} onValueChange={setPriorityFilter}>
          <SelectTrigger className="w-[130px] h-9"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Priority</SelectItem>
            <SelectItem value="normal">Normal</SelectItem>
            <SelectItem value="urgent">Urgent</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Request list */}
      <div className="space-y-2">
        {filtered.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground text-sm">No replacement requests found</div>
        ) : filtered.map(req => {
          const cl = clientMap[req.client_id];
          const curMaid = maidMap[req.current_maid_id];
          const newMaid = maidMap[req.new_maid_id];
          const days = differenceInDays(new Date(), new Date(req.created_at));
          return (
            <div key={req.id} className="rounded-lg border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-foreground cursor-pointer hover:underline" onClick={() => navigate(`/client/${req.client_id}`)}>
                      {cl?.client_name || "Unknown"}
                    </span>
                    <Badge variant={STATUS_COLORS[req.status] as any}>{STATUS_LABELS[req.status]}</Badge>
                    {req.priority === "urgent" && <Badge variant="destructive">Urgent</Badge>}
                    <span className="text-xs text-muted-foreground">{days}d ago</span>
                  </div>
                  <div className="text-sm text-muted-foreground mt-1">
                    Reason: {req.reason}
                    {curMaid && <> · Current: <span className="font-medium text-foreground">{curMaid.name}</span></>}
                    {newMaid && <> · New: <span className="font-medium text-foreground">{newMaid.name}</span></>}
                  </div>
                  {req.notes && <div className="text-xs text-muted-foreground mt-1 truncate">{req.notes}</div>}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {req.status === "open" && (
                    <Button size="sm" variant="outline" onClick={() => handleStatusChange(req.id, "searching")}>
                      Start Search
                    </Button>
                  )}
                  {req.status === "searching" && (
                    <Button size="sm" onClick={() => { setAssignReqId(req.id); setShowAssign(true); }}>
                      Assign Maid
                    </Button>
                  )}
                  {req.status === "maid_assigned" && (
                    <Button size="sm" variant="outline" onClick={() => handleStatusChange(req.id, "closed")}>
                      Close
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => { setTimelineReq(req); setShowTimeline(true); }}>
                    <Clock className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>New Replacement Request</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-sm font-medium">Client *</label>
              <Select value={form.client_id} onValueChange={v => setForm(f => ({ ...f, client_id: v, requirement_id: "", contract_id: "" }))}>
                <SelectTrigger><SelectValue placeholder="Select client" /></SelectTrigger>
                <SelectContent>
                  {clients.map(c => <SelectItem key={c.id} value={c.id}>{c.client_name} ({c.phone})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {clientReqs.length > 0 && (
              <div>
                <label className="text-sm font-medium">Requirement</label>
                <Select value={form.requirement_id} onValueChange={v => setForm(f => ({ ...f, requirement_id: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select requirement" /></SelectTrigger>
                  <SelectContent>
                    {clientReqs.map(r => <SelectItem key={r.id} value={r.id}>{r.service_type} — {r.pipeline_stage || "Fresh"}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            {clientContracts.length > 0 && (
              <div>
                <label className="text-sm font-medium">Contract</label>
                <Select value={form.contract_id} onValueChange={v => setForm(f => ({ ...f, contract_id: v }))}>
                  <SelectTrigger><SelectValue placeholder="Auto-linked or select" /></SelectTrigger>
                  <SelectContent>
                    {clientContracts.map(c => {
                      const md = maidMap[c.maid_id];
                      return <SelectItem key={c.id} value={c.id}>Contract with {md?.name || "Unknown"}</SelectItem>;
                    })}
                  </SelectContent>
                </Select>
              </div>
            )}
            {currentMaidId && maidMap[currentMaidId] && (
              <div className="rounded-md border border-border bg-muted/50 p-2 text-sm">
                <span className="text-muted-foreground">Current Maid:</span>{" "}
                <span className="font-medium text-foreground">{maidMap[currentMaidId].name}</span>
              </div>
            )}
            <div>
              <label className="text-sm font-medium">Reason *</label>
              <Select value={form.reason} onValueChange={v => setForm(f => ({ ...f, reason: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {REASONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium">Priority</label>
              <Select value={form.priority} onValueChange={v => setForm(f => ({ ...f, priority: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="normal">Normal</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium">Notes</label>
              <Textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Additional details..." rows={3} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
            <Button onClick={handleCreate}>Create Request</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign Maid Dialog */}
      <Dialog open={showAssign} onOpenChange={setShowAssign}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Assign New Maid</DialogTitle></DialogHeader>
          <div>
            <label className="text-sm font-medium">Select Maid</label>
            <Select value={assignMaidId} onValueChange={setAssignMaidId}>
              <SelectTrigger><SelectValue placeholder="Choose a maid" /></SelectTrigger>
              <SelectContent>
                {maids.filter(m => m.status === "active").map(m => (
                  <SelectItem key={m.id} value={m.id}>{m.name} — {m.work_area}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAssign(false)}>Cancel</Button>
            <Button onClick={handleAssignMaid} disabled={!assignMaidId}>Assign & Update</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Timeline Dialog */}
      <Dialog open={showTimeline} onOpenChange={setShowTimeline}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Request Timeline</DialogTitle></DialogHeader>
          {timelineReq && (
            <div className="space-y-3">
              <div className="text-sm text-muted-foreground mb-2">
                {clientMap[timelineReq.client_id]?.client_name} · {timelineReq.reason}
              </div>
              <div className="relative pl-6 space-y-4">
                {(Array.isArray(timelineReq.timeline) ? timelineReq.timeline : []).map((entry: any, i: number) => (
                  <div key={i} className="relative">
                    <div className="absolute -left-6 top-1 h-3 w-3 rounded-full border-2 border-primary bg-background" />
                    {i < (timelineReq.timeline?.length || 0) - 1 && (
                      <div className="absolute -left-[18px] top-4 h-full w-px bg-border" />
                    )}
                    <div>
                      <div className="text-sm font-medium text-foreground">{STATUS_LABELS[entry.status] || entry.status}</div>
                      <div className="text-xs text-muted-foreground">{entry.note}</div>
                      <div className="text-[10px] text-muted-foreground">{format(new Date(entry.at), "dd MMM yyyy, hh:mm a")}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
