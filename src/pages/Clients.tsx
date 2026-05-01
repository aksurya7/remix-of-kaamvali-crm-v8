import { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import { SERVICE_LABELS, ServiceType, ClientRequirement } from "@/types/maid";
import { useServiceCategories } from "@/hooks/useServiceCategories";
import ClientRegistrationWizard from "@/components/client/ClientRegistrationWizard";
import FilterConditionBuilder, { FilterCondition, FilterDefinition } from "@/components/shared/FilterConditionBuilder";
import ServiceQuickFilter from "@/components/shared/ServiceQuickFilter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import PipelineStageBadge from "@/components/shared/PipelineStageBadge";
import { Plus, MapPin, Loader2, Trash2, Search, X, Briefcase, Edit, CheckSquare, CheckCircle2, XCircle, FileUp } from "lucide-react";
import { Link } from "react-router-dom";
import { useUserRole } from "@/hooks/useUserRole";
import DeleteConfirmDialog from "@/components/DeleteConfirmDialog";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { logActivity } from "@/lib/activityLogger";
import { getClientCompletion } from "@/lib/profileCompletion";
import EditClientDialog from "@/components/EditClientDialog";
import ChangeLogViewer from "@/components/ChangeLogViewer";
import { Checkbox } from "@/components/ui/checkbox";
import WhatsAppMessageDialog from "@/components/WhatsAppMessageDialog";
import BulkCampaignDialog from "@/components/BulkCampaignDialog";
import DuplicateDetectedDialog from "@/components/DuplicateDetectedDialog";
import { MessageCircle } from "lucide-react";

export default function Clients() {
  const navigate = useNavigate();
  const [tab, setTab] = useState("list");
  const [clients, setClients] = useState<ClientRequirement[]>([]);
  const [loading, setLoading] = useState(true);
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
  const [expandedClientId, setExpandedClientId] = useState<string | null>(null);
  const [savedClientId, setSavedClientId] = useState<string | null>(null);
  const [savedClientName, setSavedClientName] = useState<string>("");

  // Requirement counts per client
  const [reqCounts, setReqCounts] = useState<Record<string, { total: number; active: number; closed: number }>>({});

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

  const fetchData = async (background = false) => {
    if (!background) setLoading(true);
    try {
      const [{ data: cd }, { data: ps }, { data: reqs }] = await Promise.all([
        supabase.from("clients").select("*").is("deleted_at", null).order("created_at", { ascending: false }),
        supabase.from("pipeline_stages").select("*").order("sort_order"),
        supabase.from("client_requirements").select("id, client_id, status"),
      ]);
      if (cd) setClients(cd as any[]);
      if (ps) setPipelineStages(ps);

      // Build requirement counts
      if (reqs) {
        const counts: Record<string, { total: number; active: number; closed: number }> = {};
        for (const r of reqs) {
          if (!counts[r.client_id]) counts[r.client_id] = { total: 0, active: 0, closed: 0 };
          counts[r.client_id].total++;
          if (r.status === "closed" || r.status === "fulfilled") counts[r.client_id].closed++;
          else counts[r.client_id].active++;
        }
        setReqCounts(counts);
      }
    } finally {
      if (!background) setLoading(false);
    }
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
    { type: "blacklisted", label: "Blacklisted", icon: "🚫", render: "select", options: [
      { value: "yes", label: "Blacklisted Only" }, { value: "no", label: "Exclude Blacklisted" },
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

      const blVal = getClientConditionValue("blacklisted");
      const matchBL = !blVal || (blVal === "yes" ? (c as any).is_blacklisted : !(c as any).is_blacklisted);

      return matchSearch && matchService && matchLoc && matchStatus && matchPipe && matchLT && matchBudMin && matchBudMax && matchWT && matchBL;
    });
  }, [clients, clientSearch, clientFilterServices, clientFilterConditions]);

  const updateStage = async (clientId: string, newStage: string, reason?: string) => {
    const updatePayload: any = { pipeline_stage: newStage };
    if (newStage.toLowerCase() === "lost") updatePayload.lost_reason = reason || null;
    if (newStage.toLowerCase() === "on hold") updatePayload.hold_reason = reason || null;
    await supabase.from("clients").update(updatePayload).eq("id", clientId);
    setClients((prev) => prev.map((c) => c.id === clientId ? { ...c, ...updatePayload } as any : c));
    toast({ title: `Stage → ${newStage}` });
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
          <ImportClientsCsvButton />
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
               <Button size="sm" className="bg-success hover:bg-success/90 text-success-foreground" onClick={() => setShowClientCampaign(true)}>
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
          <TabsTrigger value="list">Clients</TabsTrigger>
          <TabsTrigger value="add"><Plus className="mr-1 h-3 w-3" /> Add New</TabsTrigger>
        </TabsList>

        <TabsContent value="list">
          {/* Client filters */}
          <div className="mb-4 space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Search clients by name, phone, location..." value={clientSearch} onChange={(e) => setClientSearch(e.target.value)} className="pl-10" />
            </div>
            <ServiceQuickFilter selected={clientFilterServices} onChange={setClientFilterServices} />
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
            <div className="space-y-1.5">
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
                const rc = reqCounts[client.id] || { total: 0, active: 0, closed: 0 };
                const stage = (client as any).pipeline_stage || "fresh";
                const completion = getClientCompletion(client);
                return (
                <div key={client.id} className="flex items-center gap-2">
                  {selectionMode && (
                    <Checkbox
                      checked={selectedClients.has(client.id)}
                      onCheckedChange={() => toggleClientSelect(client.id)}
                    />
                  )}
                   <Card className="flex-1 hover:shadow-sm transition-shadow cursor-pointer" onClick={() => navigate(`/client/${client.id}`)}>
                     <CardContent className="p-2.5">
                       <div className="flex items-center gap-2.5">
                         <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                           {client.client_name.charAt(0).toUpperCase()}
                         </div>
                         <div className="flex-1 min-w-0">
                           <div className="flex items-center gap-1.5">
                             <p className="text-sm font-medium text-foreground truncate">{client.client_name}</p>
                             {(client as any).client_id && (
                               <span className="text-[9px] font-mono text-muted-foreground">{(client as any).client_id}</span>
                             )}
                           </div>
                           <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground mt-0.5">
                             <span className="flex items-center gap-0.5"><MapPin className="h-2.5 w-2.5" /> {client.location || "—"}</span>
                             <span>₹{client.budget_min/1000}-{client.budget_max/1000}K</span>
                             {rc.total > 0 && (
                               <span className="flex items-center gap-0.5">
                                 <Briefcase className="h-2.5 w-2.5" />
                                 {rc.total} req{rc.total !== 1 ? "s" : ""}
                               </span>
                              )}
                           </div>
                        </div>
                        {/* Stage badge + Status badges */}
                         <div className="flex items-center gap-1 flex-wrap shrink-0" onClick={(e) => e.stopPropagation()}>
                           <PipelineStageBadge
                             currentStage={stage}
                             stages={pipelineStages}
                             onChangeStage={(v, reason) => updateStage(client.id, v, reason)}
                           />
                           {(client as any).enrolled_status === "enrolled" && <span className="inline-flex items-center rounded-full px-1.5 py-0.5 text-[9px] font-medium bg-success-muted text-success-muted-foreground">Enrolled</span>}
                           {(client as any).is_blacklisted && <span className="inline-flex items-center rounded-full px-1.5 py-0.5 text-[9px] font-medium bg-destructive text-destructive-foreground">🚫 Blacklisted</span>}
                         </div>
                        {/* Minimal actions */}
                         <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                           <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={() => setEditClient(client)}>
                             <Edit className="h-3 w-3" />
                           </Button>
                           <Button size="sm" variant="ghost" className="h-6 w-6 p-0 text-destructive" onClick={() => setDeleteTarget({ id: client.id, name: client.client_name })}>
                             <Trash2 className="h-3 w-3" />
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
          <ClientRegistrationWizard pipelineStages={pipelineStages} onClientSaved={() => { void fetchData(true); }} />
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

function ImportClientsCsvButton() {
  const { isAdmin, isManager } = useUserRole();
  if (!isAdmin && !isManager) return null;
  return (
    <Link to="/import/clients">
      <Button variant="outline" size="sm">
        <FileUp className="mr-1 h-3 w-3" /> Import CSV
      </Button>
    </Link>
  );
}
