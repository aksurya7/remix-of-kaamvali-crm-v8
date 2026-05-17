import { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import AppLayout from "@/components/layout/AppLayout";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Loader2, Plus, Search, Clock, RefreshCw, Zap, X, Eye } from "lucide-react";
import { toast } from "sonner";
import { format, differenceInDays } from "date-fns";
import { cn } from "@/lib/utils";
import { logActivity } from "@/lib/activityLogger";
import FilterBar, { FilterFieldConfig, projectFilters } from "@/components/shared/FilterBar";
import DataTable from "@/components/shared/DataTable";
import { useEntityList } from "@/hooks/useEntityList";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { replacementsRegistry } from "@/lib/filters/registries/replacementsRegistry";
import type { AppliedFilter } from "@/lib/filters/types";

const PAGE_SIZE = 50;

const REASONS = ["Maid left", "Not satisfied", "Behavior issue", "Emergency", "Other"];
const ACTIVE_STATUSES = ["open", "searching", "profile_sent", "trial", "maid_assigned"];

const STATUS_LABELS: Record<string, string> = {
  open: "Open", searching: "Searching", profile_sent: "Profile Sent",
  trial: "Trial", maid_assigned: "Maid Assigned", closed: "Closed",
};
const STATUS_COLORS: Record<string, string> = {
  open: "bg-info-muted text-info-muted-foreground",
  searching: "bg-warning-muted text-warning-muted-foreground",
  profile_sent: "bg-purple-muted text-purple-muted-foreground",
  trial: "bg-purple-muted text-purple-muted-foreground",
  maid_assigned: "bg-success-muted text-success-muted-foreground",
  closed: "bg-muted text-muted-foreground",
};

const REPLACEMENT_FILTER_CONFIGS: FilterFieldConfig[] = [
  { key: "status", icon: "🔘", control: { kind: "select", options: Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label })) } },
  { key: "priority", icon: "⚡", control: { kind: "select", options: [
      { value: "normal", label: "Normal" },
      { value: "urgent", label: "Urgent" },
    ]}},
  { key: "state_bucket", label: "Stage", icon: "📊", control: { kind: "select", options: [
      { value: "open",        label: "Open" },
      { value: "in_progress", label: "In Progress" },
      { value: "fulfilled",   label: "Fulfilled" },
      { value: "cancelled",   label: "Cancelled / Closed" },
    ]}},
  { key: "reason", icon: "📝", control: { kind: "select", options: REASONS.map((r) => ({ value: r, label: r })) } },
  { key: "created_at",  label: "Requested",     icon: "📅", control: { kind: "range" } },
  { key: "updated_at",  label: "Last Activity", icon: "🕒", control: { kind: "range" } },
];

// ─── Searchable Client Select ───
function ClientSearchSelect({ clients, contracts, value, onChange }: {
  clients: any[]; contracts: any[]; value: string;
  onChange: (id: string) => void;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const filtered = useMemo(() => {
    if (!q.trim()) return clients.slice(0, 20);
    const lower = q.toLowerCase();
    return clients.filter(c =>
      c.client_name?.toLowerCase().includes(lower) ||
      c.phone?.includes(lower) ||
      c.client_id?.toLowerCase().includes(lower) ||
      contracts.some(ct => ct.client_id === c.id && ct.id.toLowerCase().includes(lower))
    ).slice(0, 20);
  }, [q, clients, contracts]);

  const selected = clients.find(c => c.id === value);

  return (
    <div ref={ref} className="relative">
      {value && selected ? (
        <div className="flex items-center gap-2 rounded-md border border-input bg-background px-3 py-2 text-sm">
          <span className="flex-1 font-medium">{selected.client_name}</span>
          <span className="text-muted-foreground text-xs">{selected.client_id || selected.phone}</span>
          <X className="h-4 w-4 cursor-pointer text-muted-foreground hover:text-foreground" onClick={() => onChange("")} />
        </div>
      ) : (
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by name, phone, client ID..."
            value={q} onChange={e => { setQ(e.target.value); setOpen(true); }}
            onFocus={() => setOpen(true)} className="pl-9"
          />
        </div>
      )}
      {open && !value && (
        <div className="absolute z-50 mt-1 w-full max-h-52 overflow-y-auto rounded-md border bg-popover shadow-lg">
          {filtered.length === 0 && <div className="px-3 py-4 text-sm text-muted-foreground text-center">No clients found</div>}
          {filtered.map(c => (
            <button key={c.id} type="button" className="w-full text-left px-3 py-2 text-sm hover:bg-accent flex items-center justify-between"
              onClick={() => { onChange(c.id); setQ(""); setOpen(false); }}>
              <span className="font-medium">{c.client_name}</span>
              <span className="text-xs text-muted-foreground">{c.client_id || c.phone}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Client Context Panel ───
function ClientContextPanel({ clientId, clients, contracts, maids, revenue }: {
  clientId: string; clients: any[]; contracts: any[]; maids: any[]; revenue: any[];
}) {
  const client = clients.find(c => c.id === clientId);
  if (!client) return null;

  const activeContracts = contracts.filter(c => c.client_id === clientId && c.status === "active");
  const firstContract = activeContracts[0];
  const maid = firstContract ? maids.find(m => m.id === firstContract.maid_id) : null;
  const daysLeft = firstContract?.end_date ? differenceInDays(new Date(firstContract.end_date), new Date()) : null;
  const totalEarnings = revenue.filter(r => r.entity_id === clientId).reduce((s, r) => s + (r.amount || 0), 0)
    + contracts.filter(c => c.client_id === clientId).reduce((s, c) => s + (c.total_fee || 0), 0);

  return (
    <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-foreground">{client.client_name}</span>
        <span className="text-xs text-muted-foreground">{client.client_id}</span>
      </div>
      <div className="grid grid-cols-2 gap-2 text-xs">
        <div><span className="text-muted-foreground">Current Maid:</span> <span className="font-medium text-foreground">{maid?.name || "—"}</span></div>
        <div><span className="text-muted-foreground">Contract Days Left:</span> <span className={cn("font-medium", daysLeft !== null && daysLeft <= 7 ? "text-destructive" : "text-foreground")}>{daysLeft !== null ? `${daysLeft}d` : "—"}</span></div>
        <div><span className="text-muted-foreground">Replacements:</span> <span className="font-medium text-foreground">{firstContract ? `${firstContract.replacements_used || 0}/${firstContract.replacements_allowed || 3}` : "—"}</span></div>
        <div><span className="text-muted-foreground">Salary:</span> <span className="font-medium text-foreground">₹{client.budget_min || 0}–₹{client.budget_max || 0}</span></div>
        <div><span className="text-muted-foreground">Assigned To:</span> <span className="font-medium text-foreground">{client.assigned_to || "—"}</span></div>
        <div><span className="text-muted-foreground">Total Earnings:</span> <span className="font-medium text-foreground">₹{totalEarnings.toLocaleString()}</span></div>
      </div>
    </div>
  );
}

function getServiceLabel(serviceType: string): string {
  const map: Record<string, string> = {
    house_maid: "House Maid", cook: "Cook", babysitter: "Babysitter",
    elder_care: "Elder Care", patient_care: "Patient Care", japa_maid: "Japa Maid",
    housekeeping: "Housekeeping", driver: "Driver", nanny: "Nanny",
  };
  return map[serviceType] || serviceType?.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase()) || "General";
}

function stateBucketFor(status: string): "open" | "in_progress" | "fulfilled" | "cancelled" {
  if (status === "open") return "open";
  if (status === "closed") return "fulfilled"; // closed via assignment = fulfilled
  if (status === "cancelled") return "cancelled";
  return "in_progress";
}

export default function Replacements() {
  const navigate = useNavigate();

  // ── Canonical list state ──
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 250);
  const [rawFilters, setRawFilters] = useState<AppliedFilter[]>([]);
  const [page, setPage] = useState(0);

  const appliedFilters = useMemo<AppliedFilter[]>(
    () => projectFilters(REPLACEMENT_FILTER_CONFIGS, rawFilters),
    [rawFilters],
  );
  useEffect(() => { setPage(0); }, [appliedFilters, debouncedSearch]);

  const list = useEntityList<any>(
    replacementsRegistry,
    { filters: appliedFilters, search: "", page, pageSize: PAGE_SIZE },
  );

  // ── Auxiliary lookup data (dialog support, metrics, relational rendering) ──
  const aux = useQuery({
    queryKey: ["replacements-aux"],
    queryFn: async () => {
      const [cl, md, ct, rq, rh, rv, ps, rrAll] = await Promise.all([
        supabase.from("clients").select("id, client_name, phone, client_id, budget_min, budget_max, assigned_to, location, services_needed, work_type, hours_needed").is("deleted_at", null),
        supabase.from("maids").select("id, name, phone, status, work_area, services, salary_expectation, skills, work_hours, experience_years, languages").is("deleted_at", null),
        supabase.from("contracts").select("id, client_id, maid_id, status, requirement_id, total_fee, replacements_used, replacements_allowed, start_date, end_date"),
        supabase.from("client_requirements").select("id, client_id, service_type, assigned_maid_id, pipeline_stage, location, hours_needed, budget_min, budget_max, work_type, skills"),
        supabase.from("client_replacements").select("*").order("created_at", { ascending: false }),
        supabase.from("revenue_entries").select("id, entity_id, amount"),
        supabase.from("pipeline_stages").select("name, sort_order").order("sort_order"),
        // Lightweight snapshot of all requests — used for metrics + duplicate detection.
        supabase.from("replacement_requests").select("id, client_id, requirement_id, status, updated_at"),
      ]);
      return {
        clients: cl.data || [],
        maids: md.data || [],
        contracts: ct.data || [],
        requirements: rq.data || [],
        replacementHistory: rh.data || [],
        revenue: rv.data || [],
        pipelineStages: ((ps.data || []).map((s: any) => s.name)),
        allRequests: rrAll.data || [],
      };
    },
    staleTime: 30_000,
  });

  const clients = aux.data?.clients ?? [];
  const maids = aux.data?.maids ?? [];
  const contracts = aux.data?.contracts ?? [];
  const requirements = aux.data?.requirements ?? [];
  const replacementHistory = aux.data?.replacementHistory ?? [];
  const revenue = aux.data?.revenue ?? [];
  const allRequests = aux.data?.allRequests ?? [];

  const clientMap = useMemo(() => Object.fromEntries(clients.map((c: any) => [c.id, c])), [clients]);
  const maidMap = useMemo(() => Object.fromEntries(maids.map((m: any) => [m.id, m])), [maids]);

  const refreshAll = () => {
    list.refetch();
    aux.refetch();
  };

  // ── Client-only filter pass (state_bucket + name_search) ──
  const rows = useMemo(() => {
    const bucket = appliedFilters.find((f) => f.field === "state_bucket")?.value as string | undefined;
    const q = debouncedSearch.trim().toLowerCase();
    if (!bucket && !q) return list.data;
    return list.data.filter((r) => {
      if (bucket && stateBucketFor(r.status) !== bucket) return false;
      if (q) {
        const cl = clientMap[r.client_id];
        const md = maidMap[r.current_maid_id];
        const newMd = maidMap[r.new_maid_id];
        const hit =
          cl?.client_name?.toLowerCase().includes(q) ||
          cl?.client_id?.toLowerCase().includes(q) ||
          cl?.phone?.includes(q) ||
          md?.name?.toLowerCase().includes(q) ||
          newMd?.name?.toLowerCase().includes(q) ||
          r.reason?.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [list.data, appliedFilters, debouncedSearch, clientMap, maidMap]);

  const clearAllFilters = () => { setRawFilters([]); setSearch(""); };
  const hasActiveFilters = rawFilters.length > 0 || !!search;

  // ── Metrics (global, from lightweight snapshot) ──
  const openCount = allRequests.filter((r: any) => r.status === "open").length;
  const searchingCount = allRequests.filter((r: any) => ["searching", "profile_sent", "trial"].includes(r.status)).length;
  const todayKey = format(new Date(), "yyyy-MM-dd");
  const closedToday = allRequests.filter((r: any) => r.status === "closed" && r.updated_at && format(new Date(r.updated_at), "yyyy-MM-dd") === todayKey).length;

  // ─────────────────────────────────────────────────────────────
  // Create dialog state + workflows (unchanged)
  // ─────────────────────────────────────────────────────────────
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ client_id: "", requirement_id: "", contract_id: "", reason: "Not satisfied", priority: "normal", notes: "" });

  const [showAssign, setShowAssign] = useState(false);
  const [assignReqId, setAssignReqId] = useState("");
  const [assignMaidId, setAssignMaidId] = useState("");
  const [assignSearch, setAssignSearch] = useState("");

  const [showMatch, setShowMatch] = useState(false);
  const [matchReqId, setMatchReqId] = useState("");
  const [matchResults, setMatchResults] = useState<any[]>([]);
  const [matchLoading, setMatchLoading] = useState(false);

  const [showHistory, setShowHistory] = useState(false);
  const [historyReq, setHistoryReq] = useState<any>(null);

  const [showTimeline, setShowTimeline] = useState(false);
  const [timelineReq, setTimelineReq] = useState<any>(null);

  const clientReqs = useMemo(() => requirements.filter((r: any) => r.client_id === form.client_id), [requirements, form.client_id]);
  const clientContracts = useMemo(() => contracts.filter((c: any) => c.client_id === form.client_id && c.status === "active"), [contracts, form.client_id]);
  const selectedReq = useMemo(() => requirements.find((r: any) => r.id === form.requirement_id), [requirements, form.requirement_id]);
  const currentMaidId = useMemo(() => {
    if (form.contract_id) {
      const ct = contracts.find((c: any) => c.id === form.contract_id);
      return ct?.maid_id;
    }
    return selectedReq?.assigned_maid_id;
  }, [form.contract_id, form.requirement_id, contracts, selectedReq]);

  const activeReplacementForReq = useMemo(() => {
    if (!form.requirement_id) return null;
    return allRequests.find((r: any) =>
      r.client_id === form.client_id &&
      r.requirement_id === form.requirement_id &&
      ACTIVE_STATUSES.includes(r.status)
    ) || null;
  }, [form.client_id, form.requirement_id, allRequests]);

  useEffect(() => {
    if (form.requirement_id) {
      const linked = clientContracts.find((c: any) => c.requirement_id === form.requirement_id);
      if (linked) setForm(f => ({ ...f, contract_id: linked.id }));
    }
  }, [form.requirement_id, clientContracts]);

  const handleCreate = async () => {
    if (!form.client_id || !form.reason) { toast.error("Select a client and reason"); return; }
    const hasActiveContract = contracts.some((c: any) => c.client_id === form.client_id && c.status === "active");
    if (!hasActiveContract) { toast.error("Client not eligible for replacement. Please enroll and create contract first."); return; }
    if (!form.requirement_id) { toast.error("Please select a requirement for the replacement"); return; }
    if (!form.contract_id) { toast.error("No contract linked. Please ensure a contract exists for this requirement."); return; }
    if (!currentMaidId) { toast.error("No current maid found. Cannot create replacement without maid context."); return; }
    const existing = allRequests.find((r: any) =>
      r.client_id === form.client_id &&
      r.requirement_id === form.requirement_id &&
      ACTIVE_STATUSES.includes(r.status)
    );
    if (existing) { toast.error("Replacement already active for this requirement"); return; }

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
    refreshAll();
  };

  const handleStatusChange = async (reqId: string, newStatus: string) => {
    const req = list.data.find((r) => r.id === reqId) || allRequests.find((r: any) => r.id === reqId);
    if (!req) return;
    const tl = Array.isArray(req.timeline) ? [...req.timeline] : [];
    tl.push({ status: newStatus, at: new Date().toISOString(), note: `Status changed to ${STATUS_LABELS[newStatus] || newStatus}` });
    const { error } = await supabase.from("replacement_requests").update({ status: newStatus, timeline: tl }).eq("id", reqId);
    if (error) { toast.error("Failed to update status"); return; }
    toast.success(`Status → ${STATUS_LABELS[newStatus] || newStatus}`);
    refreshAll();
  };

  const doAssignMaid = async (reqId: string, maidId: string, source: string) => {
    const req = list.data.find((r) => r.id === reqId);
    if (!req) return;

    const tl = Array.isArray(req.timeline) ? [...req.timeline] : [];
    tl.push({ status: "maid_assigned", at: new Date().toISOString(), note: `${source}: ${maidMap[maidId]?.name}` });
    tl.push({ status: "closed", at: new Date().toISOString(), note: "Auto-closed after maid assignment" });

    await supabase.from("replacement_requests").update({
      new_maid_id: maidId, status: "closed", timeline: tl,
    }).eq("id", reqId);

    if (req.requirement_id) {
      await supabase.from("client_requirements").update({ assigned_maid_id: maidId }).eq("id", req.requirement_id);
    }
    await supabase.from("client_replacements").insert({
      client_id: req.client_id, old_maid_id: req.current_maid_id, new_maid_id: maidId,
      reason: req.reason, notes: req.notes,
    });
    if (req.contract_id) {
      const ct = contracts.find((c: any) => c.id === req.contract_id);
      if (ct) await supabase.from("contracts").update({ replacements_used: (ct.replacements_used || 0) + 1 }).eq("id", req.contract_id);
    }
    toast.success("Maid assigned & request closed");
    logActivity("replacement_maid_assigned", `New maid ${maidMap[maidId]?.name} assigned for ${clientMap[req.client_id]?.client_name}`, "client", req.client_id);
    refreshAll();
  };

  const handleAssignMaid = async () => {
    if (!assignMaidId || !assignReqId) return;
    await doAssignMaid(assignReqId, assignMaidId, "Manually assigned");
    setShowAssign(false);
    setAssignMaidId("");
    setAssignSearch("");
  };

  const runMatch = async (reqId: string) => {
    const req = list.data.find((r) => r.id === reqId);
    if (!req) return;
    setMatchReqId(reqId);
    setMatchLoading(true);
    setShowMatch(true);
    setMatchResults([]);

    const cr = requirements.find((r: any) => r.id === req.requirement_id);
    const cl = clientMap[req.client_id];
    const svc = cr?.service_type || cl?.services_needed?.[0] || "";
    const loc = (cr?.location || cl?.location || "").toLowerCase();
    const hrs = cr?.hours_needed || cl?.hours_needed || "8";
    const budgetMax = cr?.budget_max || cl?.budget_max || 99999;

    const activeMaids = maids.filter((m: any) => m.status === "active" && m.id !== req.current_maid_id);
    const scored = activeMaids
      .filter((m: any) => m.services?.some((s: string) => s.toLowerCase().includes(svc.toLowerCase())))
      .map((m: any) => {
        let score = 0;
        if (m.work_area?.toLowerCase().includes(loc) || loc.includes(m.work_area?.toLowerCase())) score += 25;
        if (m.salary_expectation && m.salary_expectation <= budgetMax) score += 25;
        else if (m.salary_expectation) score += Math.max(0, 25 - ((m.salary_expectation - budgetMax) / budgetMax) * 25);
        if (m.work_hours === hrs) score += 15;
        score += Math.min(10, (m.experience_years || 0) * 2);
        const reqSkills = cr?.skills ? Object.values(cr.skills).flat() : [];
        const maidSkills = m.skills ? Object.values(m.skills).flat() : [];
        if (reqSkills.length > 0 && maidSkills.length > 0) {
          const overlap = (reqSkills as string[]).filter((s: string) => (maidSkills as string[]).some((ms: string) => ms === s)).length;
          score += Math.round((overlap / reqSkills.length) * 25);
        } else {
          score += 10;
        }
        return { ...m, matchScore: Math.round(score) };
      })
      .sort((a: any, b: any) => b.matchScore - a.matchScore)
      .slice(0, 10);

    setMatchResults(scored);
    setMatchLoading(false);
  };

  const assignFromMatch = async (maidId: string) => {
    setShowMatch(false);
    await doAssignMaid(matchReqId, maidId, "Auto-matched & assigned");
  };

  const getClientHistory = (clientId: string) => {
    const cl = clientMap[clientId];
    const cContracts = contracts.filter((c: any) => c.client_id === clientId);
    const cReplacements = replacementHistory.filter((r: any) => r.client_id === clientId);
    const totalEarnings = revenue.filter((r: any) => r.entity_id === clientId).reduce((s: number, r: any) => s + (r.amount || 0), 0)
      + cContracts.reduce((s: number, c: any) => s + (c.total_fee || 0), 0);
    const pastMaids = new Set<string>();
    cContracts.forEach((c: any) => pastMaids.add(c.maid_id));
    cReplacements.forEach((r: any) => { if (r.old_maid_id) pastMaids.add(r.old_maid_id); if (r.new_maid_id) pastMaids.add(r.new_maid_id); });
    return { client: cl, contracts: cContracts, replacements: cReplacements, totalEarnings, pastMaidIds: Array.from(pastMaids) };
  };

  const buildMaidTimeline = (clientId: string) => {
    const cReplacements = replacementHistory.filter((r: any) => r.client_id === clientId);
    const cContracts = contracts.filter((c: any) => c.client_id === clientId);
    const stints: { maidId: string; startDate: string | null; endDate: string | null; reason: string | null }[] = [];
    cContracts.forEach((ct: any) => { stints.push({ maidId: ct.maid_id, startDate: ct.start_date, endDate: ct.end_date, reason: null }); });
    cReplacements.forEach((r: any) => {
      if (r.old_maid_id) {
        const existing = stints.find(s => s.maidId === r.old_maid_id && !s.endDate);
        if (existing) existing.endDate = r.replacement_date;
        else stints.push({ maidId: r.old_maid_id, startDate: null, endDate: r.replacement_date, reason: r.reason });
      }
      if (r.new_maid_id) {
        stints.push({ maidId: r.new_maid_id, startDate: r.replacement_date, endDate: null, reason: null });
      }
    });
    const maidStintMap = new Map<string, typeof stints[0]>();
    stints.forEach(s => {
      const existing = maidStintMap.get(s.maidId);
      if (!existing) maidStintMap.set(s.maidId, s);
      else {
        if (s.startDate && !existing.startDate) existing.startDate = s.startDate;
        if (s.endDate && !existing.endDate) existing.endDate = s.endDate;
        if (s.reason) existing.reason = s.reason;
      }
    });
    return Array.from(maidStintMap.values());
  };

  const filteredAssignMaids = useMemo(() => {
    const active = maids.filter((m: any) => m.status === "active");
    if (!assignSearch.trim()) return active.slice(0, 20);
    const q = assignSearch.toLowerCase();
    return active.filter((m: any) => m.name?.toLowerCase().includes(q) || m.phone?.includes(q) || m.work_area?.toLowerCase().includes(q)).slice(0, 20);
  }, [maids, assignSearch]);

  const allStatuses = useMemo(() => {
    const set = new Set(Object.keys(STATUS_LABELS));
    list.data.forEach((r) => set.add(r.status));
    return Array.from(set);
  }, [list.data]);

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
      <div className="grid grid-cols-3 gap-2 mb-3">
        <div className="rounded-lg border border-border bg-card p-2.5 text-center">
          <div className="text-xl font-bold text-destructive">{openCount}</div>
          <div className="text-[10px] text-muted-foreground">Open</div>
        </div>
        <div className="rounded-lg border border-border bg-card p-2.5 text-center">
          <div className="text-xl font-bold text-warning">{searchingCount}</div>
          <div className="text-[10px] text-muted-foreground">In Progress</div>
        </div>
        <div className="rounded-lg border border-border bg-card p-2.5 text-center">
          <div className="text-xl font-bold text-success">{closedToday}</div>
          <div className="text-[10px] text-muted-foreground">Closed Today</div>
        </div>
      </div>

      {/* Canonical FilterBar */}
      <div className="mb-4">
        <FilterBar
          registry={replacementsRegistry}
          configs={REPLACEMENT_FILTER_CONFIGS}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search client, ID, phone, maid, reason…"
          filters={rawFilters}
          onFiltersChange={setRawFilters}
        />
      </div>

      {/* Canonical DataTable */}
      <DataTable<any>
        rows={rows}
        getRowId={(r) => r.id}
        page={page}
        pageCount={list.pageCount}
        pageSize={PAGE_SIZE}
        total={list.total}
        onPageChange={setPage}
        isLoading={list.isLoading || aux.isLoading}
        isFetching={list.isFetching}
        countLabel={({ total, shown, page, pageCount }) =>
          `${total.toLocaleString()} requests · showing ${shown} on page ${page + 1} of ${pageCount}`
        }
        emptyState={
          <>
            <p className="text-muted-foreground">No replacement requests match your filters.</p>
            {hasActiveFilters && (
              <Button variant="outline" className="mt-3" onClick={clearAllFilters}>
                Clear Filters
              </Button>
            )}
          </>
        }
        renderRow={(req) => {
          const cl = clientMap[req.client_id];
          const curMaid = maidMap[req.current_maid_id];
          const newMaid = maidMap[req.new_maid_id];
          const days = differenceInDays(new Date(), new Date(req.created_at));
          const contract = contracts.find((c: any) => c.id === req.contract_id);
          const reqObj = requirements.find((r: any) => r.id === req.requirement_id);
          const serviceLabel = reqObj ? getServiceLabel(reqObj.service_type) : null;

          return (
            <div className="rounded-lg border border-border bg-card p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {serviceLabel && (
                      <Badge className="text-[10px] font-semibold bg-info-muted text-info-muted-foreground">{serviceLabel} Replacement</Badge>
                    )}
                    <span className="font-semibold text-sm text-foreground cursor-pointer hover:underline" onClick={() => navigate(`/client/${req.client_id}`)}>
                      {cl?.client_name || "Unknown"}
                    </span>
                    {cl?.client_id && <span className="text-[10px] text-muted-foreground">{cl.client_id}</span>}
                    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ${STATUS_COLORS[req.status] || "bg-muted text-muted-foreground"}`}>{STATUS_LABELS[req.status] || req.status}</span>
                    {req.priority === "urgent" && <Badge className="text-[10px] bg-destructive text-destructive-foreground">Urgent</Badge>}
                    <span className="text-[10px] text-muted-foreground">{days}d</span>
                  </div>
                  <div className="text-sm text-muted-foreground mt-1">
                    Reason: {req.reason}
                    {curMaid && <> · Current: <span className="font-medium text-foreground">{curMaid.name}</span></>}
                    {newMaid && <> · New: <span className="font-medium text-foreground">{newMaid.name}</span></>}
                    {contract && <> · Repl: {contract.replacements_used || 0}/{contract.replacements_allowed || 3}</>}
                  </div>
                  {req.notes && <div className="text-xs text-muted-foreground mt-1 truncate">{req.notes}</div>}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {req.status === "open" && (
                    <Button size="sm" variant="outline" onClick={() => handleStatusChange(req.id, "searching")}>Search</Button>
                  )}
                  {["searching", "profile_sent", "trial"].includes(req.status) && (
                    <>
                      <Button size="sm" variant="outline" className="gap-1" onClick={() => runMatch(req.id)}>
                        <Zap className="h-3 w-3" /> Find Maid
                      </Button>
                      <Button size="sm" onClick={() => { setAssignReqId(req.id); setAssignSearch(""); setShowAssign(true); }}>Assign</Button>
                    </>
                  )}
                  {req.status === "maid_assigned" && (
                    <Button size="sm" variant="outline" onClick={() => handleStatusChange(req.id, "closed")}>Close</Button>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => { setHistoryReq(req); setShowHistory(true); }} title="Client History">
                    <Eye className="h-4 w-4" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => { setTimelineReq(req); setShowTimeline(true); }}>
                    <Clock className="h-4 w-4" />
                  </Button>
                  {req.status !== "closed" && (
                    <Select value={req.status} onValueChange={v => handleStatusChange(req.id, v)}>
                      <SelectTrigger className="w-[110px] h-8 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {allStatuses.map(s => <SelectItem key={s} value={s}>{STATUS_LABELS[s] || s}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  )}
                </div>
              </div>
            </div>
          );
        }}
      />

      {/* ─── Create Dialog ─── */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>New Replacement Request</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-sm font-medium">Client *</label>
              <ClientSearchSelect
                clients={clients} contracts={contracts} value={form.client_id}
                onChange={v => setForm(f => ({ ...f, client_id: v, requirement_id: "", contract_id: "" }))}
              />
            </div>
            {form.client_id && !contracts.some((c: any) => c.client_id === form.client_id && c.status === "active") && (
              <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
                ⚠️ Client not eligible for replacement. Please enroll and create contract first.
              </div>
            )}
            {form.client_id && contracts.some((c: any) => c.client_id === form.client_id && c.status === "active") && (
              <ClientContextPanel clientId={form.client_id} clients={clients} contracts={contracts} maids={maids} revenue={revenue} />
            )}
            {clientReqs.length > 0 && (
              <div>
                <label className="text-sm font-medium">Requirement *</label>
                <Select value={form.requirement_id} onValueChange={v => setForm(f => ({ ...f, requirement_id: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select requirement" /></SelectTrigger>
                  <SelectContent>
                    {clientReqs.map((r: any) => {
                      const hasActive = allRequests.some((rr: any) =>
                        rr.client_id === form.client_id &&
                        rr.requirement_id === r.id &&
                        ACTIVE_STATUSES.includes(rr.status)
                      );
                      return (
                        <SelectItem key={r.id} value={r.id} disabled={hasActive}>
                          {getServiceLabel(r.service_type)} — {r.pipeline_stage || "Fresh"}
                          {hasActive ? " (Active replacement)" : ""}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>
            )}
            {activeReplacementForReq && (
              <div className="rounded-md border border-destructive/50 bg-destructive/10 p-2 text-sm text-destructive">
                ⚠️ Replacement already active for this requirement ({STATUS_LABELS[activeReplacementForReq.status]})
              </div>
            )}
            {clientContracts.length > 0 && (
              <div>
                <label className="text-sm font-medium">Contract</label>
                <Select value={form.contract_id} onValueChange={v => setForm(f => ({ ...f, contract_id: v }))}>
                  <SelectTrigger><SelectValue placeholder="Auto-linked or select" /></SelectTrigger>
                  <SelectContent>
                    {clientContracts.map((c: any) => {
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
                <SelectContent>{REASONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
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
            <Button onClick={handleCreate} disabled={!!activeReplacementForReq}>Create Request</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Assign Maid Dialog ─── */}
      <Dialog open={showAssign} onOpenChange={setShowAssign}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Assign New Maid</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Search maid by name, phone, area..." value={assignSearch} onChange={e => setAssignSearch(e.target.value)} className="pl-9" />
            </div>
            <div className="max-h-60 overflow-y-auto space-y-1">
              {filteredAssignMaids.map((m: any) => (
                <button key={m.id} type="button"
                  className={cn("w-full text-left px-3 py-2 rounded-md text-sm hover:bg-accent flex items-center justify-between", assignMaidId === m.id && "bg-accent font-semibold")}
                  onClick={() => setAssignMaidId(m.id)}>
                  <div>
                    <div className="font-medium">{m.name}</div>
                    <div className="text-xs text-muted-foreground">{m.work_area} · {m.services?.join(", ")}</div>
                  </div>
                  {m.salary_expectation && <span className="text-xs text-muted-foreground">₹{m.salary_expectation}</span>}
                </button>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAssign(false)}>Cancel</Button>
            <Button onClick={handleAssignMaid} disabled={!assignMaidId}>Assign & Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Auto Match Dialog ─── */}
      <Dialog open={showMatch} onOpenChange={setShowMatch}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Zap className="h-4 w-4 text-primary" /> Auto Match Results</DialogTitle></DialogHeader>
          {matchLoading ? (
            <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
          ) : matchResults.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm">No matching maids found</div>
          ) : (
            <div className="max-h-80 overflow-y-auto space-y-2">
              {matchResults.map((m, i) => (
                <div key={m.id} className="flex items-center justify-between rounded-md border border-border p-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-primary">#{i + 1}</span>
                      <span className="font-medium text-sm">{m.name}</span>
                      <Badge variant="outline" className="text-[10px]">{m.matchScore}%</Badge>
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      {m.work_area} · ₹{m.salary_expectation || "N/A"} · {m.experience_years || 0}y exp
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Button size="sm" variant="outline" onClick={() => navigate(`/maid/${m.id}`)}>View</Button>
                    <Button size="sm" onClick={() => assignFromMatch(m.id)}>Assign</Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ─── Client History Dialog ─── */}
      <Dialog open={showHistory} onOpenChange={setShowHistory}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Client History</DialogTitle></DialogHeader>
          {historyReq && (() => {
            const h = getClientHistory(historyReq.client_id);
            const maidTimeline = buildMaidTimeline(historyReq.client_id);
            return (
              <div className="space-y-4">
                <div className="rounded-lg border border-border bg-muted/30 p-3">
                  <div className="font-semibold text-foreground">{h.client?.client_name}</div>
                  <div className="text-xs text-muted-foreground">{h.client?.client_id} · {h.client?.phone}</div>
                  <div className="mt-2 text-sm font-medium text-primary">Total Earnings: ₹{h.totalEarnings.toLocaleString()}</div>
                </div>

                <div>
                  <h4 className="text-sm font-semibold mb-2">Maid History</h4>
                  <div className="space-y-2">
                    {maidTimeline.map((stint, i) => {
                      const m = maidMap[stint.maidId];
                      if (!m) return null;
                      const start = stint.startDate ? new Date(stint.startDate) : null;
                      const end = stint.endDate ? new Date(stint.endDate) : null;
                      const daysWorked = start && end ? differenceInDays(end, start) : start ? differenceInDays(new Date(), start) : null;
                      return (
                        <div key={stint.maidId + i} className="rounded-md border border-border p-3">
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-sm cursor-pointer hover:underline" onClick={() => navigate(`/maid/${stint.maidId}`)}>
                              {m.name}
                            </span>
                            {!stint.endDate && <Badge variant="default" className="text-[10px]">Current</Badge>}
                          </div>
                          <div className="text-xs text-muted-foreground mt-1">
                            {start ? format(start, "dd MMM yyyy") : "—"} → {end ? format(end, "dd MMM yyyy") : "Present"}
                            {daysWorked !== null && <span className="font-medium text-foreground"> ({daysWorked} days)</span>}
                          </div>
                          {stint.reason && (
                            <div className="text-xs mt-0.5">
                              <span className="text-muted-foreground">Reason:</span>{" "}
                              <span className="text-destructive font-medium">{stint.reason}</span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                    {maidTimeline.length === 0 && <div className="text-xs text-muted-foreground">No maids linked</div>}
                  </div>
                </div>

                <div>
                  <h4 className="text-sm font-semibold mb-1">Contracts ({h.contracts.length})</h4>
                  <div className="space-y-1">
                    {h.contracts.map((ct: any) => {
                      const m = maidMap[ct.maid_id];
                      return (
                        <div key={ct.id} className="text-xs rounded-md border border-border px-3 py-2">
                          <div className="flex justify-between">
                            <span className="font-medium">{m?.name || "—"}</span>
                            <Badge variant="outline" className="text-[10px]">{ct.status}</Badge>
                          </div>
                          <div className="text-muted-foreground mt-0.5">
                            ₹{ct.total_fee || 0} · {ct.start_date || "—"} to {ct.end_date || "—"} · Repl: {ct.replacements_used || 0}/{ct.replacements_allowed || 3}
                          </div>
                        </div>
                      );
                    })}
                    {h.contracts.length === 0 && <div className="text-xs text-muted-foreground">No contracts</div>}
                  </div>
                </div>

                <div>
                  <h4 className="text-sm font-semibold mb-1">Replacement History ({h.replacements.length})</h4>
                  <div className="space-y-1">
                    {h.replacements.map((r: any) => (
                      <div key={r.id} className="text-xs rounded-md border border-border px-3 py-2">
                        <div className="flex justify-between">
                          <span>{maidMap[r.old_maid_id]?.name || "—"} → {maidMap[r.new_maid_id]?.name || "—"}</span>
                          <span className="text-muted-foreground">{r.replacement_date ? format(new Date(r.replacement_date), "dd MMM yy") : "—"}</span>
                        </div>
                        {r.reason && <div className="text-muted-foreground">Reason: {r.reason}</div>}
                      </div>
                    ))}
                    {h.replacements.length === 0 && <div className="text-xs text-muted-foreground">No replacements</div>}
                  </div>
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* ─── Timeline Dialog ─── */}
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
                      <div className="text-[10px] text-muted-foreground">{(() => { const d = new Date(entry.at || entry.date); return isNaN(d.getTime()) ? "—" : format(d, "dd MMM yyyy, hh:mm a"); })()}</div>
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
