// Phase C.2.2 — Clients page: canonical stack
// Stack: clientsRegistry → useEntityList → FilterBar → DataTable
// Auxiliary fetches (pipeline_stages, requirement counts, bulk delete limit) kept
// out of the registry — they're not filterable list data.
import { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import { SERVICE_LABELS, ServiceType, ClientRequirement } from "@/types/maid";
import { useServiceCategories } from "@/hooks/useServiceCategories";
import ClientRegistrationWizard from "@/components/client/ClientRegistrationWizard";
import ServiceQuickFilter from "@/components/shared/ServiceQuickFilter";
import { FilterFieldConfig } from "@/components/shared/FilterBar";
import OperationalToolbar, {
  projectOperationalFilters,
  QuickFilterDef,
  SortOption,
} from "@/components/shared/OperationalToolbar";
import DataTable from "@/components/shared/DataTable";
import { useColumnPrefs, ColumnDef } from "@/hooks/useColumnPrefs";
import type { SavedView } from "@/hooks/useSavedViews";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import PipelineStageBadge from "@/components/shared/PipelineStageBadge";
import {
  Plus, MapPin, Trash2, X, Briefcase, Edit, CheckSquare, FileUp, MessageCircle,
} from "lucide-react";
import { useUserRole } from "@/hooks/useUserRole";
import DeleteConfirmDialog from "@/components/DeleteConfirmDialog";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { logActivity } from "@/lib/activityLogger";
import { getClientCompletion } from "@/lib/profileCompletion";
import EditClientDialog from "@/components/EditClientDialog";
import ChangeLogViewer from "@/components/ChangeLogViewer";
import WhatsAppMessageDialog from "@/components/WhatsAppMessageDialog";
import BulkCampaignDialog from "@/components/BulkCampaignDialog";
import DuplicateDetectedDialog from "@/components/DuplicateDetectedDialog";
import { useEntityList } from "@/hooks/useEntityList";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { clientsRegistry } from "@/lib/filters/registries/clientsRegistry";
import type { AppliedFilter } from "@/lib/filters/types";

const PAGE_SIZE = 50;

const CLIENT_QUICK_FILTERS: QuickFilterDef[] = [
  { key: "status", label: "Status", icon: "🔘", mode: "single", options: [
    { value: "open",    label: "Open",    tone: "info" },
    { value: "matched", label: "Matched", tone: "success" },
    { value: "closed",  label: "Closed",  tone: "warn" },
  ]},
  { key: "work_type", label: "Type", icon: "⏰", mode: "multi", options: [
    { value: "full_time", label: "Full Time" },
    { value: "part_time", label: "Part Time" },
    { value: "live_in",   label: "Live In" },
  ]},
  { key: "enrolled_status", label: "Enrolled", icon: "✅", mode: "single", options: [
    { value: "enrolled",     label: "Enrolled",     tone: "success" },
    { value: "not_enrolled", label: "Not Enrolled", tone: "info" },
  ]},
];

const CLIENT_SORT_OPTIONS: SortOption[] = [
  { label: "Newest first", column: "created_at", ascending: false },
  { label: "Oldest first", column: "created_at", ascending: true },
  { label: "Name A→Z",     column: "client_name", ascending: true },
  { label: "Name Z→A",     column: "client_name", ascending: false },
  { label: "Budget: high", column: "budget_max",  ascending: false },
  { label: "Budget: low",  column: "budget_min",  ascending: true },
];

const CLIENT_COLUMN_DEFS: ColumnDef[] = [
  { id: "pipeline",   label: "Pipeline stage",  icon: "📌" },
  { id: "badges",     label: "Status badges",   icon: "🏷️" },
  { id: "actions",    label: "Quick actions",   icon: "⚡" },
];

/** Client-side post-filter for clientOnly registry fields (budget overlap). */
function applyClientOnlyFilters(rows: ClientRequirement[], filters: AppliedFilter[]): ClientRequirement[] {
  const budget = filters.find((f) => f.field === "budget_overlap")?.value as
    | { min?: number; max?: number } | undefined;
  if (!budget || (!budget.min && !budget.max)) return rows;
  return rows.filter((c) => {
    const okMin = budget.min === undefined || c.budget_max >= budget.min;
    const okMax = budget.max === undefined || c.budget_min <= budget.max;
    return okMin && okMax;
  });
}

export default function Clients() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { labelMap: svcLabelMap, iconMap: svcIconMap } = useServiceCategories();

  // Tab + auxiliary data
  const [tab, setTab] = useState("list");
  const [pipelineStages, setPipelineStages] = useState<any[]>([]);
  const [bulkDeleteLimit, setBulkDeleteLimit] = useState(10);
  const [reqCounts, setReqCounts] = useState<Record<string, { total: number; active: number; closed: number }>>({});

  // Canonical list state
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 250);
  const [rawFilters, setRawFilters] = useState<AppliedFilter[]>([]);
  const [filterServices, setFilterServices] = useState<string[]>([]);
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState<SortOption | null>(CLIENT_SORT_OPTIONS[0]);
  const { visible: visibleCols, toggle: toggleCol } = useColumnPrefs("clients", CLIENT_COLUMN_DEFS);

  // Selection + dialogs
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [editClient, setEditClient] = useState<any>(null);
  const [logClient, setLogClient] = useState<any>(null);
  const [waClientDialog, setWaClientDialog] = useState<any>(null);
  const [showClientCampaign, setShowClientCampaign] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [clientDuplicate, setClientDuplicate] = useState<{ name: string; id: string } | null>(null);

  // Auxiliary fetches — pipeline stages + bulk delete limit + requirement counts
  useEffect(() => {
    (async () => {
      const [{ data: ps }, { data: cs }, { data: reqs }] = await Promise.all([
        supabase.from("pipeline_stages").select("*").order("sort_order"),
        supabase.from("company_settings").select("bulk_delete_limit").limit(1).maybeSingle(),
        supabase.from("client_requirements").select("id, client_id, status"),
      ]);
      if (ps) setPipelineStages(ps);
      if (cs && (cs as any).bulk_delete_limit) setBulkDeleteLimit((cs as any).bulk_delete_limit);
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
    })();
  }, []);

  // Filter configs (pipeline_stage options depend on dynamic pipeline_stages fetch)
  const filterConfigs: FilterFieldConfig[] = useMemo(() => [
    { key: "location",        icon: "📍", control: { kind: "smart-select", fieldName: "location" } },
    { key: "status",          icon: "🔘", control: { kind: "select", options: [
        { value: "open", label: "Open" }, { value: "matched", label: "Matched" }, { value: "closed", label: "Closed" },
      ]}},
    { key: "pipeline_stage",  icon: "📌", control: { kind: "select",
        options: pipelineStages.map((s: any) => ({ value: s.name, label: s.name })) }},
    { key: "lead_type",       icon: "🎯", control: { kind: "select", options: [
        { value: "unknown", label: "Unknown" }, { value: "legit", label: "Legit" }, { value: "not_legit", label: "Not Legit" },
      ]}},
    { key: "budget_overlap",  label: "Budget Range", icon: "₹", control: { kind: "range" } },
    { key: "work_type",       icon: "⏰", control: { kind: "multi-badge", options: [
        { value: "full_time", label: "Full Time" }, { value: "part_time", label: "Part Time" }, { value: "live_in", label: "Live In" },
      ]}},
    { key: "is_blacklisted",  label: "Blacklisted", icon: "🚫", control: { kind: "boolean-yesno" }},
    { key: "enrolled_status", label: "Enrolled", icon: "✅", control: { kind: "select", options: [
        { value: "enrolled", label: "Enrolled" }, { value: "not_enrolled", label: "Not Enrolled" },
      ]}},
  ], [pipelineStages]);

  // Project filters → server, merge service quick filter
  const appliedFilters = useMemo<AppliedFilter[]>(() => {
    const projected = projectOperationalFilters(filterConfigs, rawFilters);
    if (filterServices.length) {
      projected.push({ field: "services_needed", op: "contains", value: filterServices });
    }
    return projected;
  }, [rawFilters, filterServices, filterConfigs]);

  useEffect(() => { setPage(0); }, [appliedFilters, debouncedSearch]);

  const list = useEntityList<ClientRequirement>(clientsRegistry, {
    filters: appliedFilters,
    search: debouncedSearch,
    sort: sort ? { column: sort.column, ascending: sort.ascending } : undefined,
    page,
    pageSize: PAGE_SIZE,
  });

  const rows = useMemo(
    () => applyClientOnlyFilters(list.data, appliedFilters),
    [list.data, appliedFilters],
  );

  // Selection helpers
  const toggleSelect = (id: string) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  const selectAllOnPage = () => setSelectedIds(new Set(rows.map((r) => r.id)));
  const clearSelection = () => setSelectedIds(new Set());
  const exitSelectionMode = () => { setSelectionMode(false); clearSelection(); };

  // Mutations
  const updateStage = async (clientId: string, newStage: string, reason?: string) => {
    const payload: any = { pipeline_stage: newStage };
    if (newStage.toLowerCase() === "lost") payload.lost_reason = reason || null;
    if (newStage.toLowerCase() === "on hold") payload.hold_reason = reason || null;
    await supabase.from("clients").update(payload).eq("id", clientId);
    toast({ title: `Stage → ${newStage}` });
    list.refetch();
  };

  const softDeleteClient = async (id: string, name: string) => {
    await supabase.from("clients").update({ deleted_at: new Date().toISOString() } as any).eq("id", id);
    logActivity("record_deleted", `Soft-deleted client "${name}"`, "client", id);
    toast({ title: `${name} moved to trash` });
    list.refetch();
  };

  const bulkSoftDeleteClients = async () => {
    if (selectedIds.size > bulkDeleteLimit) {
      toast({ title: "Limit Exceeded", description: `You can only delete ${bulkDeleteLimit} records at a time.`, variant: "destructive" });
      return;
    }
    for (const id of selectedIds) {
      await supabase.from("clients").update({ deleted_at: new Date().toISOString() } as any).eq("id", id);
    }
    logActivity("bulk_deleted", `Bulk soft-deleted ${selectedIds.size} clients`, "client");
    toast({ title: `${selectedIds.size} clients moved to trash` });
    exitSelectionMode();
    list.refetch();
  };

  const clearAllFilters = () => {
    setRawFilters([]);
    setFilterServices([]);
    setSearch("");
  };

  const hasActiveFilters = filterServices.length > 0 || rawFilters.length > 0 || !!search;

  return (
    <AppLayout>
      {/* Header */}
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-xl font-bold text-foreground">Client Requirements</h2>
        <div className="flex flex-wrap items-center gap-2">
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
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="mb-4">
          <TabsTrigger value="list">Clients</TabsTrigger>
          <TabsTrigger value="add"><Plus className="mr-1 h-3 w-3" /> Add New</TabsTrigger>
        </TabsList>

        <TabsContent value="list">
          {/* Operational Toolbar */}
          <div className="sticky top-0 z-20 -mx-1 mb-3 bg-background/95 px-1 pb-2 pt-1 backdrop-blur supports-[backdrop-filter]:bg-background/70">
            <OperationalToolbar
              registry={clientsRegistry}
              configs={filterConfigs}
              search={search}
              onSearchChange={setSearch}
              searchPlaceholder="Search clients by name, phone, location..."
              filters={rawFilters}
              onFiltersChange={setRawFilters}
              quickFilters={CLIENT_QUICK_FILTERS}
              extraQuick={<ServiceQuickFilter selected={filterServices} onChange={setFilterServices} />}
              extraChips={filterServices.map((s) => (
                <Badge key={s} variant="default" className="h-7 gap-1 rounded-md px-2 text-[11px]">
                  {svcIconMap[s]} {svcLabelMap[s]}
                  <X className="ml-0.5 h-3 w-3 cursor-pointer" onClick={() => setFilterServices((p) => p.filter((x) => x !== s))} />
                </Badge>
              ))}
              hasExtraActive={filterServices.length > 0}
              onClearAll={clearAllFilters}
              viewsEntity="clients"
              viewsExtra={filterServices}
              onApplyView={(v: SavedView) => {
                setSearch(v.search);
                setRawFilters(v.filters);
                setFilterServices(Array.isArray(v.extra) ? v.extra : []);
              }}
              columnDefs={CLIENT_COLUMN_DEFS}
              visibleColumns={visibleCols}
              onToggleColumn={toggleCol}
              sortOptions={CLIENT_SORT_OPTIONS}
              currentSort={sort ? { column: sort.column, ascending: sort.ascending } : null}
              onSortChange={setSort}
            />
          </div>

          {/* Canonical DataTable */}
          <DataTable<ClientRequirement>
            rows={rows}
            getRowId={(c) => c.id}
            page={page}
            pageCount={list.pageCount}
            pageSize={PAGE_SIZE}
            total={list.total}
            onPageChange={setPage}
            isLoading={list.isLoading}
            isFetching={list.isFetching}
            selectionMode={selectionMode}
            selectedIds={selectedIds}
            onToggleSelect={toggleSelect}
            onSelectAllOnPage={selectAllOnPage}
            onClearSelection={clearSelection}
            countLabel={({ total, shown, page, pageCount }) =>
              `${total.toLocaleString()} clients · showing ${shown} on page ${page + 1} of ${pageCount}`
            }
            toolbar={
              selectionMode && selectedIds.size > 0 ? (
                <>
                  <Button size="sm" className="bg-success hover:bg-success/90 text-success-foreground" onClick={() => setShowClientCampaign(true)}>
                    <MessageCircle className="mr-1 h-3 w-3" /> WhatsApp ({selectedIds.size})
                  </Button>
                  <Button size="sm" variant="destructive" onClick={bulkSoftDeleteClients}>
                    <Trash2 className="mr-1 h-3 w-3" /> Delete ({selectedIds.size})
                  </Button>
                </>
              ) : null
            }
            emptyState={
              <>
                <p className="text-muted-foreground">No clients match your filters.</p>
                {hasActiveFilters && (
                  <Button variant="outline" className="mt-3" onClick={clearAllFilters}>Clear Filters</Button>
                )}
              </>
            }
            renderRow={(client, ctx) => {
              const rc = reqCounts[client.id] || { total: 0, active: 0, closed: 0 };
              const stage = (client as any).pipeline_stage || "fresh";
              const completion = getClientCompletion(client);
              return (
                <div className="flex items-center gap-2">
                  {ctx.selectionMode && (
                    <Checkbox checked={ctx.selected} onCheckedChange={ctx.toggleSelect} />
                  )}
                  <Card
                    className="flex-1 cursor-pointer transition-shadow hover:shadow-sm"
                    onClick={() => navigate(`/client/${client.id}`)}
                  >
                    <CardContent className="p-2.5">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                          {client.client_name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-sm font-medium text-foreground">{client.client_name}</p>
                            {(client as any).client_id && (
                              <span className="font-mono text-[9px] text-muted-foreground">{(client as any).client_id}</span>
                            )}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-muted-foreground">
                            <span className="flex items-center gap-0.5"><MapPin className="h-2.5 w-2.5" /> {client.location || "—"}</span>
                            <span>₹{client.budget_min / 1000}-{client.budget_max / 1000}K</span>
                            {rc.total > 0 && (
                              <span className="flex items-center gap-0.5">
                                <Briefcase className="h-2.5 w-2.5" />
                                {rc.total} req{rc.total !== 1 ? "s" : ""}
                              </span>
                            )}
                          </div>
                        </div>
                        {(visibleCols.has("pipeline") || visibleCols.has("badges")) && (
                          <div className="flex shrink-0 flex-wrap items-center gap-1" onClick={(e) => e.stopPropagation()}>
                            {visibleCols.has("pipeline") && (
                              <PipelineStageBadge
                                currentStage={stage}
                                stages={pipelineStages}
                                onChangeStage={(v, reason) => updateStage(client.id, v, reason)}
                              />
                            )}
                            {visibleCols.has("badges") && (client as any).enrolled_status === "enrolled" && (
                              <span className="inline-flex items-center rounded-full bg-success-muted px-1.5 py-0.5 text-[9px] font-medium text-success-muted-foreground">Enrolled</span>
                            )}
                            {visibleCols.has("badges") && (client as any).is_blacklisted && (
                              <span className="inline-flex items-center rounded-full bg-destructive px-1.5 py-0.5 text-[9px] font-medium text-destructive-foreground">🚫 Blacklisted</span>
                            )}
                          </div>
                        )}
                        {visibleCols.has("actions") && (
                          <div className="flex shrink-0 items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                            <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={() => setEditClient(client)}>
                              <Edit className="h-3 w-3" />
                            </Button>
                            <Button size="sm" variant="ghost" className="h-6 w-6 p-0 text-destructive" onClick={() => setDeleteTarget({ id: client.id, name: client.client_name })}>
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </div>
              );
            }}
          />
        </TabsContent>

        <TabsContent value="add">
          <ClientRegistrationWizard pipelineStages={pipelineStages} onClientSaved={() => { list.refetch(); }} />
        </TabsContent>
      </Tabs>

      {/* Dialogs */}
      {editClient && (
        <EditClientDialog
          client={editClient}
          open={!!editClient}
          onClose={() => setEditClient(null)}
          onSaved={() => { setEditClient(null); list.refetch(); }}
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
            budget: `${waClientDialog.budget_min / 1000}-${waClientDialog.budget_max / 1000}K`,
          }}
        />
      )}
      <BulkCampaignDialog
        open={showClientCampaign}
        onClose={() => setShowClientCampaign(false)}
        entityType="client"
        recipients={rows.filter((c) => selectedIds.has(c.id)).map((c) => ({
          name: c.client_name,
          phone: c.phone,
          variables: {
            name: c.client_name,
            location: c.location,
            services: c.services_needed.map((s: string) => SERVICE_LABELS[s as ServiceType]).join(", "),
            budget: `${c.budget_min / 1000}-${c.budget_max / 1000}K`,
          },
        }))}
      />
      {deleteTarget && (
        <DeleteConfirmDialog
          open={!!deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onConfirm={() => softDeleteClient(deleteTarget.id, deleteTarget.name)}
          entityName={deleteTarget.name}
          entityType="client"
        />
      )}
      {clientDuplicate && (
        <DuplicateDetectedDialog
          open={!!clientDuplicate}
          onClose={() => setClientDuplicate(null)}
          entityType="client"
          entityName={clientDuplicate.name}
          entityId={clientDuplicate.id}
          onView={() => setClientDuplicate(null)}
          onContinue={() => setClientDuplicate(null)}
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
