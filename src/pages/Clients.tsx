import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { Link } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import { SERVICE_LABELS, ServiceType, ClientRequirement, MaidProfile, SERVICE_ICONS } from "@/types/maid";
import { useServiceCategories } from "@/hooks/useServiceCategories";
import WorkTypeHoursSelector from "@/components/shared/WorkTypeHoursSelector";
import ServiceSelector from "@/components/shared/ServiceSelector";
import TimingSelector from "@/components/shared/TimingSelector";
import MaidPreferencesForm from "@/components/shared/MaidPreferencesForm";
import FilterConditionBuilder, { FilterCondition, FilterDefinition } from "@/components/shared/FilterConditionBuilder";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { MUMBAI_AREAS } from "@/data/serviceSkills";
import SmartSelect from "@/components/SmartSelect";
import ClientServiceSkills from "@/components/ClientServiceSkills";
import { Plus, Target, MapPin, Clock, IndianRupee, Settings2, Loader2, Trash2, Search, X, Zap, Users, Briefcase, ChevronDown, ChevronUp, MessageCircle, Edit, History, CheckSquare, CheckCircle2, XCircle } from "lucide-react";
import DeleteConfirmDialog from "@/components/DeleteConfirmDialog";
import { getMatchShareText, getWhatsAppShareLink } from "@/lib/whatsappUtils";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { logActivity } from "@/lib/activityLogger";
import ProfileCompletionBar from "@/components/ProfileCompletionBar";
import { getClientCompletion } from "@/lib/profileCompletion";
import EditClientDialog from "@/components/EditClientDialog";
import ChangeLogViewer from "@/components/ChangeLogViewer";
import { Checkbox } from "@/components/ui/checkbox";
import WhatsAppMessageDialog from "@/components/WhatsAppMessageDialog";
import BulkCampaignDialog from "@/components/BulkCampaignDialog";
import DuplicateDetectedDialog from "@/components/DuplicateDetectedDialog";
import ClientRequirements from "@/components/ClientRequirements";
import RevenueTracker from "@/components/RevenueTracker";



function ClientPhoneField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [status, setStatus] = useState<"idle"|"checking"|"valid"|"duplicate"|"invalid">("idle");
  const [dupInfo, setDupInfo] = useState<{ name: string; id: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const isValid = (p: string) => /^\d{10}$/.test(p.replace(/\s/g, ""));

  useEffect(() => {
    clearTimeout(timer.current);
    if (!value) { setStatus("idle"); setDupInfo(null); return; }
    if (!isValid(value)) { setStatus("invalid"); setDupInfo(null); return; }
    setStatus("checking");
    timer.current = setTimeout(async () => {
      try {
        const { data: dups } = await supabase.from("clients").select("id, client_name").eq("phone", value.replace(/\s/g, "")).is("deleted_at", null).limit(1);
        if (dups && dups.length > 0) {
          setStatus("duplicate");
          setDupInfo({ name: (dups[0] as any).client_name, id: (dups[0] as any).id });
        } else { setStatus("valid"); setDupInfo(null); }
      } catch { setStatus("valid"); setDupInfo(null); }
    }, 500);
    return () => clearTimeout(timer.current);
  }, [value]);

  return (
    <div className="space-y-1.5">
      <Label>Phone *</Label>
      <div className="relative">
        <Input type="tel" placeholder="10-digit phone" value={value} onChange={(e) => onChange(e.target.value)}
          className={status === "duplicate" || status === "invalid" ? "border-destructive pr-8" : status === "valid" ? "border-green-500 pr-8" : "pr-8"} />
        <span className="absolute right-2 top-1/2 -translate-y-1/2">
          {status === "checking" && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
          {status === "valid" && <CheckCircle2 className="h-4 w-4 text-green-500" />}
          {(status === "duplicate" || status === "invalid") && <XCircle className="h-4 w-4 text-destructive" />}
        </span>
      </div>
      {status === "invalid" && <p className="text-xs text-destructive">Enter valid 10-digit number</p>}
      {status === "valid" && <p className="text-xs text-green-600">✓ Phone available</p>}
      {status === "duplicate" && dupInfo && (
        <div className="rounded-md border border-destructive/50 bg-destructive/5 p-2 text-xs">
          <p className="text-destructive font-medium">⚠️ Client already exists: {dupInfo.name}</p>
          <button onClick={() => window.open(`/clients`, "_self")} className="text-primary underline">View →</button>
        </div>
      )}
    </div>
  );
}

function ClientEmailField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const isValidEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
  const status = !value ? "idle" : isValidEmail(value) ? "valid" : "invalid";
  return (
    <div className="space-y-1.5">
      <Label>Email (Optional)</Label>
      <div className="relative">
        <Input type="email" placeholder="email@example.com" value={value} onChange={(e) => onChange(e.target.value)}
          className={status === "invalid" ? "border-destructive pr-8" : status === "valid" ? "border-green-500 pr-8" : "pr-8"} />
        <span className="absolute right-2 top-1/2 -translate-y-1/2">
          {status === "valid" && <CheckCircle2 className="h-4 w-4 text-green-500" />}
          {status === "invalid" && <XCircle className="h-4 w-4 text-destructive" />}
        </span>
      </div>
      {status === "invalid" && <p className="text-xs text-destructive">Invalid email format</p>}
    </div>
  );
}

interface MatchWeights {
  service: number;
  location: number;
  salary: number;
  hours: number;
  experience: number;
  language: number;
}

const DEFAULT_WEIGHTS: MatchWeights = {
  service: 30,
  location: 25,
  salary: 20,
  hours: 15,
  experience: 5,
  language: 5,
};

function matchScore(client: ClientRequirement, maid: MaidProfile, weights: MatchWeights): { total: number; breakdown: { param: string; score: number; maxScore: number; detail: string }[] } {
  const breakdown: { param: string; score: number; maxScore: number; detail: string }[] = [];
  let total = 0;
  const maxTotal = Object.values(weights).reduce((a, b) => a + b, 0);

  // Service
  const serviceOverlap = client.services_needed.filter((s) => maid.services.includes(s));
  const serviceScore = client.services_needed.length > 0 ? Math.round((serviceOverlap.length / client.services_needed.length) * weights.service) : 0;
  total += serviceScore;
  breakdown.push({ param: "Services", score: serviceScore, maxScore: weights.service, detail: `${serviceOverlap.length}/${client.services_needed.length} match` });

  // Location
  const locMatch = maid.work_area.toLowerCase().includes(client.location.toLowerCase()) || client.location.toLowerCase().includes(maid.work_area.toLowerCase());
  const locScore = locMatch ? weights.location : 0;
  total += locScore;
  breakdown.push({ param: "Location", score: locScore, maxScore: weights.location, detail: locMatch ? "match" : "different" });

  // Salary
  let salScore = 0;
  if (maid.salary_expectation) {
    if (maid.salary_expectation <= client.budget_max) salScore = weights.salary;
    else if (maid.salary_expectation <= client.budget_max * 1.2) salScore = Math.round(weights.salary * 0.5);
  }
  total += salScore;
  breakdown.push({ param: "Salary", score: salScore, maxScore: weights.salary, detail: maid.salary_expectation ? `₹${maid.salary_expectation.toLocaleString()}` : "N/A" });

  // Hours
  const maidHours = parseInt(maid.work_hours);
  const clientHours = parseInt(client.hours_needed);
  const hoursScore = maidHours >= clientHours ? weights.hours : 0;
  total += hoursScore;
  breakdown.push({ param: "Hours", score: hoursScore, maxScore: weights.hours, detail: `${maidHours}h vs ${clientHours}h needed` });

  // Experience
  const exp = maid.experience_years || 0;
  const expScore = Math.min(weights.experience, Math.round((exp / 10) * weights.experience));
  total += expScore;
  breakdown.push({ param: "Experience", score: expScore, maxScore: weights.experience, detail: `${exp} years` });

  // Language
  const langScore = maid.languages?.length > 0 ? weights.language : 0;
  total += langScore;
  breakdown.push({ param: "Language", score: langScore, maxScore: weights.language, detail: maid.languages?.join(", ") || "N/A" });

  const pct = maxTotal > 0 ? Math.round((total / maxTotal) * 100) : 0;
  return { total: pct, breakdown };
}

// Auto Match component
function AutoMatchView({ clients, maids, weights, onSelectClient }: {
  clients: ClientRequirement[];
  maids: MaidProfile[];
  weights: MatchWeights;
  onSelectClient: (c: ClientRequirement) => void;
}) {
  const [expandedClient, setExpandedClient] = useState<string | null>(null);
  const [expandedMaid, setExpandedMaid] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"clients" | "maids">("clients");

  // For each client, find best matching maids
  const clientOpportunities = useMemo(() => {
    return clients.filter(c => c.status === "open").map((client) => {
      const matches = maids.map((maid) => ({
        maid,
        ...matchScore(client, maid, weights),
      })).sort((a, b) => b.total - a.total);
      const goodMatches = matches.filter((m) => m.total >= 50);
      return { client, matches: matches.slice(0, 5), goodCount: goodMatches.length, bestScore: matches[0]?.total || 0 };
    }).sort((a, b) => b.goodCount - a.goodCount);
  }, [clients, maids, weights]);

  // For each maid, find potential clients they could serve
  const maidOpportunities = useMemo(() => {
    return maids.filter(m => m.status === "active").map((maid) => {
      const potentialClients = clients.filter(c => c.status === "open").map((client) => ({
        client,
        ...matchScore(client, maid, weights),
      })).sort((a, b) => b.total - a.total);
      const goodMatches = potentialClients.filter((c) => c.total >= 50);
      return { maid, potentialClients: potentialClients.slice(0, 5), goodCount: goodMatches.length, bestScore: potentialClients[0]?.total || 0 };
    }).sort((a, b) => b.goodCount - a.goodCount);
  }, [clients, maids, weights]);

  const clientsWithMatches = clientOpportunities.filter(c => c.goodCount > 0).length;
  const maidsWithOpportunity = maidOpportunities.filter(m => m.goodCount > 0).length;

  return (
    <div className="space-y-4">
      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3">
        <Card className="cursor-pointer border-2 transition-colors" style={{ borderColor: viewMode === "clients" ? "hsl(var(--primary))" : "transparent" }} onClick={() => setViewMode("clients")}>
          <CardContent className="p-4 text-center">
            <Users className="mx-auto h-6 w-6 text-primary mb-1" />
            <p className="text-2xl font-bold text-foreground">{clientsWithMatches}/{clients.filter(c => c.status === "open").length}</p>
            <p className="text-xs text-muted-foreground">Clients with potential maids</p>
          </CardContent>
        </Card>
        <Card className="cursor-pointer border-2 transition-colors" style={{ borderColor: viewMode === "maids" ? "hsl(var(--primary))" : "transparent" }} onClick={() => setViewMode("maids")}>
          <CardContent className="p-4 text-center">
            <Briefcase className="mx-auto h-6 w-6 text-primary mb-1" />
            <p className="text-2xl font-bold text-foreground">{maidsWithOpportunity}/{maids.filter(m => m.status === "active").length}</p>
            <p className="text-xs text-muted-foreground">Maids with potential work</p>
          </CardContent>
        </Card>
      </div>

      {viewMode === "clients" && (
        <div className="space-y-3">
          <p className="text-sm font-medium text-foreground">📋 Client Opportunities — explore which clients can be fulfilled</p>
          {clientOpportunities.map(({ client, matches, goodCount, bestScore }) => (
            <Collapsible key={client.id} open={expandedClient === client.id} onOpenChange={(open) => setExpandedClient(open ? client.id : null)}>
              <Card>
                <CardContent className="p-3">
                  <CollapsibleTrigger className="w-full">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3 text-left">
                        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${goodCount >= 3 ? "bg-green-100 text-green-700" : goodCount >= 1 ? "bg-yellow-100 text-yellow-700" : "bg-red-100 text-red-700"}`}>
                          {goodCount}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">{client.client_name}</p>
                          <p className="text-[10px] text-muted-foreground">
                            {client.services_needed.map(s => SERVICE_LABELS[s as ServiceType]).join(" + ")} · {client.location} · ₹{client.budget_max/1000}K
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={goodCount >= 3 ? "default" : "secondary"} className="text-[10px]">
                          {goodCount} match{goodCount !== 1 ? "es" : ""}
                        </Badge>
                        {expandedClient === client.id ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                      </div>
                    </div>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div className="mt-3 border-t pt-3 space-y-2">
                      {matches.length === 0 ? (
                        <p className="text-xs text-muted-foreground">No matching maids found</p>
                      ) : matches.map(({ maid, total }) => (
                        <div key={maid.id} className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <span className={`inline-flex h-6 w-10 items-center justify-center rounded text-[10px] font-bold ${total >= 70 ? "bg-green-100 text-green-700" : total >= 50 ? "bg-yellow-100 text-yellow-700" : "bg-red-100 text-red-700"}`}>{total}%</span>
                            <span className="font-medium text-foreground">{maid.name}</span>
                            <span className="text-muted-foreground">{maid.work_area} · ₹{maid.salary_expectation?.toLocaleString() || "N/A"}</span>
                          </div>
                          <Link to={`/maid/${maid.id}`} target="_blank" className="text-primary hover:underline text-[10px]">View</Link>
                        </div>
                      ))}
                      <Button size="sm" variant="outline" className="w-full mt-2 text-xs" onClick={() => onSelectClient(client)}>
                        <Target className="mr-1 h-3 w-3" /> Full Match Analysis
                      </Button>
                    </div>
                  </CollapsibleContent>
                </CardContent>
              </Card>
            </Collapsible>
          ))}
        </div>
      )}

      {viewMode === "maids" && (
        <div className="space-y-3">
          <p className="text-sm font-medium text-foreground">👩‍💼 Maid Opportunities — maids who can get work from open requirements</p>
          {maidOpportunities.map(({ maid, potentialClients, goodCount }) => (
            <Collapsible key={maid.id} open={expandedMaid === maid.id} onOpenChange={(open) => setExpandedMaid(open ? maid.id : null)}>
              <Card>
                <CardContent className="p-3">
                  <CollapsibleTrigger className="w-full">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3 text-left">
                        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${goodCount >= 3 ? "bg-green-100 text-green-700" : goodCount >= 1 ? "bg-yellow-100 text-yellow-700" : "bg-red-100 text-red-700"}`}>
                          {goodCount}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">{maid.name}</p>
                          <p className="text-[10px] text-muted-foreground">
                            {maid.services.map(s => SERVICE_LABELS[s]).join(", ")} · {maid.work_area} · ₹{maid.salary_expectation?.toLocaleString() || "N/A"}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={goodCount >= 3 ? "default" : "secondary"} className="text-[10px]">
                          {goodCount} client{goodCount !== 1 ? "s" : ""}
                        </Badge>
                        {expandedMaid === maid.id ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                      </div>
                    </div>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div className="mt-3 border-t pt-3 space-y-2">
                      {potentialClients.length === 0 ? (
                        <p className="text-xs text-muted-foreground">No matching clients found</p>
                      ) : potentialClients.map(({ client, total }) => (
                        <div key={client.id} className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <span className={`inline-flex h-6 w-10 items-center justify-center rounded text-[10px] font-bold ${total >= 70 ? "bg-green-100 text-green-700" : total >= 50 ? "bg-yellow-100 text-yellow-700" : "bg-red-100 text-red-700"}`}>{total}%</span>
                            <span className="font-medium text-foreground">{client.client_name}</span>
                            <span className="text-muted-foreground">{client.location} · ₹{client.budget_min/1000}-{client.budget_max/1000}K</span>
                          </div>
                          <Button size="sm" variant="ghost" className="text-primary text-[10px] h-6 px-2" onClick={() => onSelectClient(client)}>
                            Match
                          </Button>
                        </div>
                      ))}
                      <Link to={`/maid/${maid.id}`} target="_blank">
                        <Button size="sm" variant="outline" className="w-full mt-2 text-xs">View Maid Profile</Button>
                      </Link>
                    </div>
                  </CollapsibleContent>
                </CardContent>
              </Card>
            </Collapsible>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Clients() {
  const [tab, setTab] = useState("list");
  const [selectedClient, setSelectedClient] = useState<ClientRequirement | null>(null);
  const [newReq, setNewReq] = useState<Record<string, any>>({});
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [clients, setClients] = useState<ClientRequirement[]>([]);
  const [maids, setMaids] = useState<MaidProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [showWeights, setShowWeights] = useState(false);
  const [weights, setWeights] = useState<MatchWeights>(DEFAULT_WEIGHTS);
  const { toast } = useToast();

  // Client list filters
  const [clientSearch, setClientSearch] = useState("");
  const [clientFilterConditions, setClientFilterConditions] = useState<FilterCondition[]>([]);
  const { categories: serviceCategories, labelMap: svcLabelMap, iconMap: svcIconMap } = useServiceCategories();

  // Quick service filter badges
  const [clientFilterServices, setClientFilterServices] = useState<string[]>([]);

  // Edit/Log state
  const [editClient, setEditClient] = useState<any>(null);
  const [logClient, setLogClient] = useState<any>(null);
  const [pipelineStages, setPipelineStages] = useState<any[]>([]);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedClients, setSelectedClients] = useState<Set<string>>(new Set());
  const [waClientDialog, setWaClientDialog] = useState<any>(null);
  const [showClientCampaign, setShowClientCampaign] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [bulkDeleteLimit, setBulkDeleteLimit] = useState(10);
  const [clientDuplicate, setClientDuplicate] = useState<{ name: string; id: string } | null>(null);
  const [detailClient, setDetailClient] = useState<any>(null);

  const toggleClientSelect = (id: string) => {
    setSelectedClients((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  useEffect(() => { fetchData(); fetchBulkLimit(); }, []);

  const fetchBulkLimit = async () => {
    const { data } = await supabase.from("company_settings").select("bulk_delete_limit").limit(1).maybeSingle();
    if (data && (data as any).bulk_delete_limit) setBulkDeleteLimit((data as any).bulk_delete_limit);
  };

  const fetchData = async () => {
    setLoading(true);
    const [{ data: cd }, { data: md }, { data: ps }] = await Promise.all([
      supabase.from("clients").select("*").is("deleted_at", null).order("created_at", { ascending: false }),
      supabase.from("maids").select("*"),
      supabase.from("pipeline_stages").select("*").order("sort_order"),
    ]);
    if (cd) setClients(cd as any[]);
    if (md) setMaids(md as unknown as MaidProfile[]);
    if (ps) setPipelineStages(ps);
    setLoading(false);
  };

  const toggleClientService = (s: string) => {
    setClientFilterServices((prev) => prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]);
  };

  const getClientConditionValue = (type: string) => clientFilterConditions.find((c) => c.type === type)?.value;

  const clientFilterDefs: FilterDefinition[] = useMemo(() => [
    { type: "location", label: "Location", icon: "📍", render: "smart-select", fieldName: "location" },
    { type: "status", label: "Status", icon: "🔘", render: "select", options: [
      { value: "open", label: "Open" }, { value: "matched", label: "Matched" }, { value: "closed", label: "Closed" },
    ]},
    { type: "pipeline", label: "Pipeline Stage", icon: "📌", render: "select", options: pipelineStages.map((s: any) => ({ value: s.name, label: s.name })) },
    { type: "lead_type", label: "Lead Type", icon: "🎯", render: "select", options: [
      { value: "unknown", label: "Unknown" }, { value: "legit", label: "Legit" }, { value: "not_legit", label: "Not Legit" },
    ]},
    { type: "budget", label: "Budget Range", icon: "₹", render: "range" },
    { type: "work_type", label: "Work Type", icon: "⏰", render: "multi-badge", options: [
      { value: "full_time", label: "Full Time" }, { value: "part_time", label: "Part Time" }, { value: "live_in", label: "Live In" },
    ]},
  ], [pipelineStages]);

  const filteredClients = useMemo(() => {
    return clients.filter((c) => {
      const matchSearch = !clientSearch || c.client_name.toLowerCase().includes(clientSearch.toLowerCase()) || c.phone.includes(clientSearch) || c.location.toLowerCase().includes(clientSearch.toLowerCase());
      const matchService = clientFilterServices.length === 0 || clientFilterServices.every((s) => (c.services_needed as string[]).includes(s));

      const locVal = getClientConditionValue("location");
      const matchLoc = !locVal || c.location.toLowerCase().includes(locVal.toLowerCase());

      const statusVal = getClientConditionValue("status");
      const matchStatus = !statusVal || c.status === statusVal;

      const pipeVal = getClientConditionValue("pipeline");
      const matchPipe = !pipeVal || (c as any).pipeline_stage === pipeVal;

      const ltVal = getClientConditionValue("lead_type");
      const matchLT = !ltVal || (c as any).lead_type === ltVal;

      const budgetVal = getClientConditionValue("budget") as any;
      const matchBudMin = !budgetVal?.min || c.budget_max >= parseInt(budgetVal.min);
      const matchBudMax = !budgetVal?.max || c.budget_min <= parseInt(budgetVal.max);

      const wtVal = getClientConditionValue("work_type") as string[] | undefined;
      const matchWT = !wtVal || wtVal.length === 0 || wtVal.includes((c as any).work_type || "full_time");

      return matchSearch && matchService && matchLoc && matchStatus && matchPipe && matchLT && matchBudMin && matchBudMax && matchWT;
    });
  }, [clients, clientSearch, clientFilterServices, clientFilterConditions]);

  const matchResults = selectedClient
    ? maids
        .map((maid) => ({ maid, ...matchScore(selectedClient, maid, weights) }))
        .sort((a, b) => b.total - a.total)
    : [];

  const fulfillmentPct = matchResults.length > 0
    ? Math.round(matchResults.filter((r) => r.total >= 60).length / matchResults.length * 100)
    : 0;

  const update = (k: string, v: any) => setNewReq((p) => ({ ...p, [k]: v }));

  const saveClient = async () => {
    // Mandatory field validation
    if (!newReq.client_name?.trim()) {
      toast({ title: "Name is required", variant: "destructive" });
      return;
    }
    const phone = (newReq.phone || "").replace(/\s/g, "");
    if (!phone || !/^\d{10}$/.test(phone)) {
      toast({ title: "Valid 10-digit phone is required", variant: "destructive" });
      return;
    }

    // Duplicate detection
    const { data: phoneDup } = await supabase.from("clients").select("id, client_name").eq("phone", phone).is("deleted_at", null).limit(1);
    if (phoneDup && phoneDup.length > 0) {
      setClientDuplicate({ name: (phoneDup[0] as any).client_name, id: (phoneDup[0] as any).id });
      return;
    }

    const payload: any = {
      client_name: newReq.client_name.trim(),
      phone,
      email: newReq.email || null,
      location: newReq.location || "",
      services_needed: selectedServices,
      budget_min: parseInt(newReq.budget_min) || 0,
      budget_max: parseInt(newReq.budget_max) || 0,
      hours_needed: newReq.hours_needed || "8",
      work_type: newReq.work_type || "full_time",
      timing: newReq.timing || null,
      bhk: newReq.bhk || null,
      special_requirements: newReq.special || null,
      pipeline_stage: newReq.pipeline_stage || pipelineStages[0]?.name || "fresh",
      lost_reason: newReq.lost_reason || null,
      hold_reason: newReq.hold_reason || null,
      ready_to_pay_status: newReq.ready_to_pay_status || "not_asked",
      ready_to_pay: newReq.ready_to_pay_status === "yes",
      pref_age_min: parseInt(newReq.pref_age_min) || null,
      pref_age_max: parseInt(newReq.pref_age_max) || null,
      pref_religion: newReq.pref_religion || null,
      pref_caste: newReq.pref_caste || null,
      pref_locations: newReq.pref_locations || [],
      pref_experience: newReq.pref_experience || "any",
      pref_experience_years: parseInt(newReq.pref_experience_years) || null,
      pref_notes: newReq.pref_notes || null,
    };
    const { error } = await supabase.from("clients").insert(payload);
    if (!error) {
      logActivity("client_added", `Added client "${newReq.client_name}"`, "client");
      toast({ title: "Client Saved ✅" });
      setNewReq({});
      setSelectedServices([]);
      fetchData();
      setTab("list");
    } else {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const updateWeight = (key: keyof MatchWeights, value: number) => {
    setWeights((prev) => ({ ...prev, [key]: value }));
  };

  const softDeleteClient = async (id: string, name: string) => {
    await supabase.from("clients").update({ deleted_at: new Date().toISOString() } as any).eq("id", id);
    logActivity("record_deleted", `Soft-deleted client "${name}"`, "client", id);
    toast({ title: `${name} moved to trash` });
    fetchData();
  };

  const bulkSoftDeleteClients = async () => {
    if (selectedClients.size > bulkDeleteLimit) {
      toast({ title: "Limit Exceeded", description: `You can only delete ${bulkDeleteLimit} records at a time. Contact admin to increase.`, variant: "destructive" });
      return;
    }
    for (const id of selectedClients) {
      await supabase.from("clients").update({ deleted_at: new Date().toISOString() } as any).eq("id", id);
    }
    logActivity("bulk_deleted", `Bulk soft-deleted ${selectedClients.size} clients`, "client");
    toast({ title: `${selectedClients.size} clients moved to trash` });
    exitSelectionMode();
    fetchData();
  };

  const exitSelectionMode = () => {
    setSelectionMode(false);
    setSelectedClients(new Set());
  };

  const hasClientFilters = clientFilterServices.length > 0 || clientFilterConditions.length > 0 || !!clientSearch;

  if (loading) return <AppLayout><div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div></AppLayout>;

  return (
    <AppLayout>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-xl font-bold text-foreground">Client Requirements</h2>
        <div className="flex items-center gap-2">
          {!selectionMode ? (
            <Button variant="outline" size="sm" onClick={() => setSelectionMode(true)}>
              <CheckSquare className="mr-1 h-3 w-3" /> Select
            </Button>
          ) : (
            <Button variant="outline" size="sm" onClick={exitSelectionMode}>
              <X className="mr-1 h-3 w-3" /> Cancel
            </Button>
          )}
          {selectionMode && selectedClients.size > 0 && (
            <>
              <Button size="sm" className="bg-green-600 hover:bg-green-700" onClick={() => setShowClientCampaign(true)}>
                <MessageCircle className="mr-1 h-3 w-3" /> WhatsApp ({selectedClients.size})
              </Button>
              <Button size="sm" variant="destructive" onClick={bulkSoftDeleteClients}>
                <Trash2 className="mr-1 h-3 w-3" /> Delete ({selectedClients.size})
              </Button>
            </>
          )}
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="mb-4">
          <TabsTrigger value="list">Requirements</TabsTrigger>
          <TabsTrigger value="auto"><Zap className="mr-1 h-3 w-3" /> Auto Match</TabsTrigger>
          <TabsTrigger value="add"><Plus className="mr-1 h-3 w-3" /> Add New</TabsTrigger>
          {selectedClient && <TabsTrigger value="match"><Target className="mr-1 h-3 w-3" /> Matches</TabsTrigger>}
          <TabsTrigger value="detail">📋 {detailClient ? detailClient.client_name : "Client Profile"}</TabsTrigger>
        </TabsList>

        <TabsContent value="list">
          {/* Client filters */}
          <div className="mb-4 space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Search clients by name, phone, location..." value={clientSearch} onChange={(e) => setClientSearch(e.target.value)} className="pl-10" />
            </div>
            <div>
              <p className="mb-1.5 text-xs font-medium text-muted-foreground">Services needed (select multiple)</p>
              <div className="flex flex-wrap gap-2">
                <Badge variant={clientFilterServices.length === 0 ? "default" : "outline"} className="cursor-pointer" onClick={() => setClientFilterServices([])}>All</Badge>
                {serviceCategories.map((svc) => (
                  <Badge key={svc.key} variant={clientFilterServices.includes(svc.key) ? "default" : "outline"} className="cursor-pointer" onClick={() => toggleClientService(svc.key)}>
                    {svc.icon} {svc.label}
                  </Badge>
                ))}
              </div>
            </div>
            <FilterConditionBuilder
              definitions={clientFilterDefs}
              conditions={clientFilterConditions}
              onChange={setClientFilterConditions}
            />
            {hasClientFilters && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-muted-foreground">Active:</span>
                {clientFilterServices.map((s) => (
                  <Badge key={s} variant="default" className="gap-1 text-[10px]">{svcIconMap[s]} {svcLabelMap[s]} <X className="h-3 w-3 cursor-pointer" onClick={() => toggleClientService(s)} /></Badge>
                ))}
                <button className="text-xs text-primary hover:underline" onClick={() => { setClientFilterServices([]); setClientFilterConditions([]); setClientSearch(""); }}>Clear all</button>
              </div>
            )}
          </div>

          <p className="mb-3 text-sm text-muted-foreground">{filteredClients.length} clients found</p>
          {filteredClients.length === 0 ? (
            <Card><CardContent className="p-8 text-center"><p className="text-muted-foreground">No clients match your filters.</p></CardContent></Card>
          ) : (
            <div className="space-y-3">
              {/* Select all — only in selection mode */}
              {selectionMode && (
                <div className="flex items-center gap-2">
                  <Checkbox
                    checked={selectedClients.size === filteredClients.length && filteredClients.length > 0}
                    onCheckedChange={(checked) => setSelectedClients(checked ? new Set(filteredClients.map(c => c.id)) : new Set())}
                  />
                  <span className="text-xs text-muted-foreground">{selectedClients.size > 0 ? `${selectedClients.size} selected` : "Select all"}</span>
                </div>
              )}
               {filteredClients.map((client) => {
                const completion = getClientCompletion(client);
                return (
                <div key={client.id} className="flex items-start gap-2">
                  {selectionMode && (
                    <Checkbox
                      checked={selectedClients.has(client.id)}
                      onCheckedChange={() => toggleClientSelect(client.id)}
                      className="mt-4"
                    />
                  )}
                  <Card className="flex-1">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-foreground">{client.client_name}</p>
                          {(client as any).lead_score > 0 && (
                            <span className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${(client as any).lead_score >= 7 ? "bg-green-100 text-green-700" : (client as any).lead_score >= 4 ? "bg-yellow-100 text-yellow-700" : "bg-red-100 text-red-700"}`}>
                              {(client as any).lead_score}
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1"><MapPin className="h-3 w-3" /> {client.location}</span>
                          <span className="flex items-center gap-1"><IndianRupee className="h-3 w-3" /> {client.budget_min/1000}-{client.budget_max/1000}K</span>
                          {client.timing && <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {client.timing}</span>}
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {client.services_needed.map((s) => (
                            <Badge key={s} variant="outline" className="text-[10px]">{SERVICE_ICONS[s as ServiceType]} {SERVICE_LABELS[s as ServiceType]}</Badge>
                          ))}
                        </div>
                        <div className="mt-1.5 flex items-center gap-2 flex-wrap">
                          <Badge variant="outline" className="text-[10px]">{client.status}</Badge>
                          {(client as any).pipeline_stage && (client as any).pipeline_stage !== "fresh" && (
                            <Badge variant="secondary" className="text-[10px]">📌 {(client as any).pipeline_stage}</Badge>
                          )}
                          {(client as any).pipeline_stage === "Lost" && (client as any).lost_reason && (
                            <Badge variant="destructive" className="text-[10px]">❌ {(client as any).lost_reason}</Badge>
                          )}
                          {(client as any).pipeline_stage === "On Hold" && (client as any).hold_reason && (
                            <Badge className="text-[10px] bg-yellow-100 text-yellow-800">⏸ {(client as any).hold_reason}</Badge>
                          )}
                          {(client as any).lead_type === "legit" && <Badge className="text-[10px] bg-green-100 text-green-700">✅ Legit</Badge>}
                          {(client as any).lead_type === "not_legit" && <Badge className="text-[10px] bg-red-100 text-red-700">❌ Not Legit</Badge>}
                          {(client as any).enrolled_status === "enrolled" && <Badge className="text-[10px] bg-blue-100 text-blue-700">📄 Enrolled</Badge>}
                          <ProfileCompletionBar percentage={completion.percentage} missing={completion.missing} compact />
                        </div>
                      </div>
                      <div className="flex flex-col gap-1 shrink-0 ml-2">
                        <Button size="sm" variant="outline" onClick={() => { setDetailClient(client); setTab("detail"); }}>
                          📋 View
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setEditClient(client)}>
                          <Edit className="mr-1 h-3 w-3" /> Edit
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => { setSelectedClient(client as any); setTab("match"); }}>
                          <Target className="mr-1 h-3 w-3" /> Match
                        </Button>
                        <Button size="sm" variant="ghost" className="text-xs" onClick={() => setLogClient(client)}>
                          <History className="mr-1 h-3 w-3" /> Log
                        </Button>
                        <Button size="sm" variant="ghost" className="text-destructive text-xs" onClick={() => setDeleteTarget({ id: client.id, name: client.client_name })}>
                          <Trash2 className="mr-1 h-3 w-3" /> Delete
                        </Button>
                        <Button size="sm" variant="ghost" className="text-green-600 text-xs" onClick={() => setWaClientDialog(client)}>
                          <MessageCircle className="mr-1 h-3 w-3" /> WA
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="add">
          <Card>
            <CardHeader><CardTitle className="text-sm">New Client Requirement</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Client Name</Label>
                  <Input placeholder="Name" value={newReq.client_name || ""} onChange={(e) => update("client_name", e.target.value)} />
                </div>
              <ClientPhoneField value={newReq.phone || ""} onChange={(v) => update("phone", v)} />
                <ClientEmailField value={newReq.email || ""} onChange={(v) => update("email", v)} />
                <div className="space-y-1.5">
                  <Label>Location</Label>
                  <SmartSelect fieldName="location" value={newReq.location || ""} onChange={(v) => update("location", v)} placeholder="Select area" />
                </div>
                <div className="space-y-1.5">
                  <Label>Timing</Label>
                  {(newReq.work_type || "full_time") !== "live_in" ? (
                    <TimingSelector value={newReq.timing || ""} onChange={(v) => update("timing", v)} />
                  ) : (
                    <p className="text-xs text-muted-foreground">24-hour (Live-in)</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label>Budget Min (₹)</Label>
                  <Input type="number" placeholder="16000" value={newReq.budget_min || ""} onChange={(e) => update("budget_min", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Budget Max (₹)</Label>
                  <Input type="number" placeholder="17000" value={newReq.budget_max || ""} onChange={(e) => update("budget_max", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>BHK</Label>
                  <Input placeholder="e.g. 2BHK" value={newReq.bhk || ""} onChange={(e) => update("bhk", e.target.value)} />
                </div>
              </div>
              {/* Work Type + Hours */}
              <WorkTypeHoursSelector
                workType={newReq.work_type || ""}
                workHours={newReq.hours_needed || ""}
                onWorkTypeChange={(v) => update("work_type", v)}
                onWorkHoursChange={(v) => update("hours_needed", v)}
                showTimePicker={false}
              />
              <ServiceSelector
                selected={selectedServices}
                onChange={setSelectedServices}
                variant="badges"
                label="Services Needed"
              />
              {/* Service Skills — what tasks they want */}
              {selectedServices.length > 0 && (
                <ClientServiceSkills
                  selectedServices={selectedServices}
                  skills={newReq.client_skills || {}}
                  onSkillsChange={(s) => update("client_skills", s)}
                  notes={newReq.special || ""}
                  onNotesChange={(v) => update("special", v)}
                />
              )}
              {selectedServices.length === 0 && (
                <div className="space-y-1.5">
                  <Label>Special Requirements</Label>
                  <Textarea placeholder="Any special needs..." value={newReq.special || ""} onChange={(e) => update("special", e.target.value)} rows={2} />
                </div>
              )}

              {/* Lead Qualification */}
              <Card>
                <CardContent className="p-4 space-y-4">
                  <h3 className="text-sm font-semibold text-primary">📊 Lead Qualification</h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>Pipeline Stage</Label>
                      <Select value={newReq.pipeline_stage || pipelineStages[0]?.name || "fresh"} onValueChange={(v) => update("pipeline_stage", v)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {pipelineStages.map((s: any) => (
                            <SelectItem key={s.id} value={s.name}>{s.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Ready to Pay Agency Fees? *</Label>
                      <Select value={newReq.ready_to_pay_status || "not_asked"} onValueChange={(v) => update("ready_to_pay_status", v)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="not_asked">Not Asked</SelectItem>
                          <SelectItem value="yes">Yes</SelectItem>
                          <SelectItem value="no">No</SelectItem>
                          <SelectItem value="maybe_later">Maybe Later</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  {(newReq.pipeline_stage === "Lost") && (
                    <div className="space-y-1.5">
                      <Label>Lost Reason *</Label>
                      <SmartSelect fieldName="lost_reason" value={newReq.lost_reason || ""} onChange={(v) => update("lost_reason", v)} placeholder="Select reason" />
                    </div>
                  )}
                  {(newReq.pipeline_stage === "On Hold") && (
                    <div className="space-y-1.5">
                      <Label>Hold Reason *</Label>
                      <Textarea placeholder="Why is this client on hold?" value={newReq.hold_reason || ""} onChange={(e) => update("hold_reason", e.target.value)} rows={2} />
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Maid Preferences */}
              <MaidPreferencesForm form={newReq} onChange={update} />

              <Button className="w-full" onClick={saveClient}>Save Requirement</Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="match">
          {selectedClient && (
            <div>
              <Card className="mb-4">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm font-semibold text-foreground">{selectedClient.client_name}'s Requirement</p>
                      <p className="text-xs text-muted-foreground">
                        {selectedClient.services_needed.map((s) => SERVICE_LABELS[s as ServiceType]).join(" + ")} · {selectedClient.location} · ₹{selectedClient.budget_min/1000}-{selectedClient.budget_max/1000}K{selectedClient.timing ? ` · ${selectedClient.timing}` : ""}
                      </p>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => setShowWeights(!showWeights)}>
                      <Settings2 className="h-4 w-4" />
                    </Button>
                  </div>

                  {/* Fulfillment probability */}
                  <div className="mt-3 rounded-md bg-muted p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium">Fulfillment Probability</span>
                      <span className={`text-sm font-bold ${fulfillmentPct >= 60 ? "text-green-600" : fulfillmentPct >= 30 ? "text-yellow-600" : "text-red-600"}`}>
                        {fulfillmentPct}%
                      </span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-muted-foreground/20">
                      <div
                        className={`h-full rounded-full transition-all ${fulfillmentPct >= 60 ? "bg-green-500" : fulfillmentPct >= 30 ? "bg-yellow-500" : "bg-red-500"}`}
                        style={{ width: `${fulfillmentPct}%` }}
                      />
                    </div>
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      {matchResults.filter((r) => r.total >= 60).length} of {matchResults.length} maids score 60%+
                    </p>
                  </div>
                </CardContent>
              </Card>

              {/* Configurable weights */}
              {showWeights && (
                <Card className="mb-4">
                  <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Settings2 className="h-4 w-4" /> Match Parameters</CardTitle></CardHeader>
                  <CardContent className="space-y-3">
                    {(Object.entries(weights) as [keyof MatchWeights, number][]).map(([key, val]) => (
                      <div key={key} className="flex items-center gap-3">
                        <span className="w-24 text-xs font-medium capitalize">{key}</span>
                        <Slider
                          value={[val]}
                          min={0}
                          max={50}
                          step={5}
                          onValueChange={([v]) => updateWeight(key, v)}
                          className="flex-1"
                        />
                        <span className="w-8 text-right text-xs font-bold">{val}</span>
                      </div>
                    ))}
                    <Button size="sm" variant="outline" onClick={() => setWeights(DEFAULT_WEIGHTS)} className="w-full text-xs">
                      Reset to Default
                    </Button>
                  </CardContent>
                </Card>
              )}

              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm text-muted-foreground">{matchResults.length} profiles ranked by match score</p>
                <Button size="sm" variant="outline" onClick={() => {
                  const text = getMatchShareText(
                    selectedClient!.client_name,
                    matchResults.slice(0, 5).map(r => ({ name: r.maid.name, score: r.total, area: r.maid.work_area, salary: r.maid.salary_expectation }))
                  );
                  window.open(getWhatsAppShareLink(text), "_blank");
                }}>
                  <MessageCircle className="mr-1 h-3 w-3" /> Share Results
                </Button>
              </div>

              <div className="space-y-3">
                {matchResults.map(({ maid, total, breakdown }) => (
                  <Card key={maid.id}>
                    <CardContent className="p-4">
                      <div className="flex items-start gap-3">
                        <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-lg font-bold ${
                          total >= 70 ? "bg-green-100 text-green-700" : total >= 40 ? "bg-yellow-100 text-yellow-700" : "bg-red-100 text-red-700"
                        }`}>
                          {total}%
                        </div>
                        <div className="min-w-0 flex-1">
                          <Link to={`/maid/${maid.id}`} className="font-medium text-primary hover:underline">{maid.name}</Link>
                          <p className="text-xs text-muted-foreground">{maid.work_area} · ₹{maid.salary_expectation?.toLocaleString() || "N/A"} · {maid.work_hours}hrs</p>
                          <div className="mt-2 space-y-1">
                            {breakdown.map((b, i) => (
                              <div key={i} className="flex items-center gap-2 text-[10px]">
                                <span className="w-16 text-muted-foreground">{b.param}:</span>
                                <div className="flex-1 h-1.5 rounded-full bg-muted-foreground/20">
                                  <div
                                    className="h-full rounded-full bg-primary transition-all"
                                    style={{ width: b.maxScore > 0 ? `${(b.score / b.maxScore) * 100}%` : "0%" }}
                                  />
                                </div>
                                <span className="w-12 text-right font-medium">{b.score}/{b.maxScore}</span>
                                <span className="text-muted-foreground">({b.detail})</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </TabsContent>

        <TabsContent value="auto">
          <AutoMatchView clients={clients} maids={maids} weights={weights} onSelectClient={(c) => { setSelectedClient(c); setTab("match"); }} />
        </TabsContent>

        {/* Client Detail View with Requirements & Revenue */}
        <TabsContent value="detail">
          {!detailClient ? (
            <Card>
              <CardContent className="py-10 text-center">
                <p className="text-sm font-medium text-foreground">No client selected</p>
                <p className="mt-1 text-xs text-muted-foreground">Select a client from the list to view profile, requirements, revenue, and activity.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-foreground">{detailClient.client_name}</h3>
                <Button size="sm" variant="ghost" onClick={() => { setDetailClient(null); setTab("list"); }}>
                  <X className="mr-1 h-3 w-3" /> Close
                </Button>
              </div>
              <Card>
                <CardContent className="p-4">
                  <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                    <div><p className="text-[10px] text-muted-foreground">Phone</p><p className="text-xs font-medium">{detailClient.phone}</p></div>
                    {detailClient.email && <div><p className="text-[10px] text-muted-foreground">Email</p><p className="text-xs font-medium">{detailClient.email}</p></div>}
                    <div><p className="text-[10px] text-muted-foreground">Location</p><p className="text-xs font-medium">{detailClient.location}</p></div>
                    <div><p className="text-[10px] text-muted-foreground">Budget</p><p className="text-xs font-medium">₹{detailClient.budget_min/1000}-{detailClient.budget_max/1000}K</p></div>
                    <div><p className="text-[10px] text-muted-foreground">Status</p><Badge variant="outline">{detailClient.status}</Badge></div>
                    {(detailClient as any).pipeline_stage && (
                      <div><p className="text-[10px] text-muted-foreground">Pipeline</p><Badge variant="secondary">{(detailClient as any).pipeline_stage}</Badge></div>
                    )}
                    {(detailClient as any).pipeline_stage === "Lost" && (detailClient as any).lost_reason && (
                      <div><p className="text-[10px] text-muted-foreground">Lost Reason</p><Badge variant="destructive" className="text-[10px]">{(detailClient as any).lost_reason}</Badge></div>
                    )}
                    {(detailClient as any).pipeline_stage === "On Hold" && (detailClient as any).hold_reason && (
                      <div><p className="text-[10px] text-muted-foreground">Hold Reason</p><Badge className="text-[10px] bg-yellow-100 text-yellow-800">{(detailClient as any).hold_reason}</Badge></div>
                    )}
                    {detailClient.enrolled_status === "enrolled" && <div><p className="text-[10px] text-muted-foreground">Enrolled</p><Badge className="bg-blue-100 text-blue-700 text-[10px]">📄 Enrolled</Badge></div>}
                  </div>
                </CardContent>
              </Card>

              {/* Maid Preferences */}
              {((detailClient as any).pref_age_min || (detailClient as any).pref_age_max || (detailClient as any).pref_religion || (detailClient as any).pref_caste || ((detailClient as any).pref_locations || []).length > 0 || (detailClient as any).pref_experience !== "any") && (
                <Card>
                  <CardContent className="p-4">
                    <h4 className="text-xs font-semibold text-primary mb-2">👤 Maid Preferences</h4>
                    <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                      {((detailClient as any).pref_age_min || (detailClient as any).pref_age_max) && (
                        <div><p className="text-[10px] text-muted-foreground">Age Range</p><p className="text-xs font-medium">{(detailClient as any).pref_age_min || "?"} - {(detailClient as any).pref_age_max || "?"} yrs</p></div>
                      )}
                      {(detailClient as any).pref_religion && (
                        <div><p className="text-[10px] text-muted-foreground">Religion</p><p className="text-xs font-medium">{(detailClient as any).pref_religion}</p></div>
                      )}
                      {(detailClient as any).pref_caste && (
                        <div><p className="text-[10px] text-muted-foreground">Caste</p><p className="text-xs font-medium">{(detailClient as any).pref_caste}</p></div>
                      )}
                      {(detailClient as any).pref_experience && (detailClient as any).pref_experience !== "any" && (
                        <div><p className="text-[10px] text-muted-foreground">Experience</p><p className="text-xs font-medium capitalize">{(detailClient as any).pref_experience}{(detailClient as any).pref_experience_years ? ` (${(detailClient as any).pref_experience_years}+ yrs)` : ""}</p></div>
                      )}
                      {((detailClient as any).pref_locations || []).length > 0 && (
                        <div className="col-span-2 sm:col-span-3"><p className="text-[10px] text-muted-foreground">Preferred Locations</p>
                          <div className="flex flex-wrap gap-1 mt-0.5">{((detailClient as any).pref_locations || []).map((l: string) => <Badge key={l} variant="outline" className="text-[10px]">{l}</Badge>)}</div>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )}

              <Tabs defaultValue="requirements">
                <TabsList>
                  <TabsTrigger value="requirements">Requirements</TabsTrigger>
                  <TabsTrigger value="revenue">Revenue</TabsTrigger>
                  <TabsTrigger value="activity">Activity</TabsTrigger>
                </TabsList>
                <TabsContent value="requirements">
                  <ClientRequirements clientId={detailClient.id} />
                </TabsContent>
                <TabsContent value="revenue">
                  <RevenueTracker entityType="client" entityId={detailClient.id} />
                </TabsContent>
                <TabsContent value="activity">
                  <p className="text-xs text-muted-foreground py-4 text-center">
                    <Button variant="outline" size="sm" onClick={() => setLogClient(detailClient)}>
                      <History className="mr-1 h-3 w-3" /> View Activity Log
                    </Button>
                  </p>
                </TabsContent>
              </Tabs>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {editClient && (
        <EditClientDialog
          client={editClient}
          open={!!editClient}
          onClose={() => setEditClient(null)}
          onSaved={(updated) => {
            setClients((prev) => prev.map((c) => c.id === updated.id ? updated : c));
            setEditClient(null);
          }}
          pipelineStages={pipelineStages}
        />
      )}
      {logClient && (
        <ChangeLogViewer
          entityType="client"
          entityId={logClient.id}
          entityName={logClient.client_name}
          open={!!logClient}
          onClose={() => setLogClient(null)}
        />
      )}

      {/* WhatsApp Message Dialog */}
      {waClientDialog && (
        <WhatsAppMessageDialog
          open={!!waClientDialog}
          onClose={() => setWaClientDialog(null)}
          recipientName={waClientDialog.client_name}
          recipientPhone={waClientDialog.phone}
          category="client"
          variables={{
            name: waClientDialog.client_name,
            location: waClientDialog.location,
            services: waClientDialog.services_needed.map((s: string) => SERVICE_LABELS[s as ServiceType]).join(", "),
            budget: `${waClientDialog.budget_min/1000}-${waClientDialog.budget_max/1000}K`,
          }}
        />
      )}

      {/* Bulk Campaign Dialog */}
      <BulkCampaignDialog
        open={showClientCampaign}
        onClose={() => setShowClientCampaign(false)}
        entityType="client"
        recipients={filteredClients.filter((c) => selectedClients.has(c.id)).map((c) => ({
          name: c.client_name,
          phone: c.phone,
          variables: {
            name: c.client_name,
            location: c.location,
            services: c.services_needed.map((s: string) => SERVICE_LABELS[s as ServiceType]).join(", "),
            budget: `${c.budget_min/1000}-${c.budget_max/1000}K`,
          },
        }))}
      />

      {/* Delete confirmation */}
      {deleteTarget && (
        <DeleteConfirmDialog
          open={!!deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onConfirm={() => softDeleteClient(deleteTarget.id, deleteTarget.name)}
          entityName={deleteTarget.name}
          entityType="client"
        />
      )}

      {/* Client Duplicate Detection Dialog */}
      {clientDuplicate && (
        <DuplicateDetectedDialog
          open={!!clientDuplicate}
          onClose={() => setClientDuplicate(null)}
          entityType="client"
          entityName={clientDuplicate.name}
          entityId={clientDuplicate.id}
          onView={() => {
            const c = clients.find((cl) => cl.id === clientDuplicate.id);
            if (c) { setDetailClient(c); setTab("detail"); }
            setClientDuplicate(null);
          }}
          onContinue={() => {
            setClientDuplicate(null);
          }}
        />
      )}
    </AppLayout>
  );
}
