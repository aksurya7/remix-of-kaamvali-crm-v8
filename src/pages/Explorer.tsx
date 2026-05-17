import { useState, useEffect, useMemo } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Table2, BarChart3 } from "lucide-react";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useServiceCategories } from "@/hooks/useServiceCategories";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card } from "@/components/ui/card";
import { FilterCondition, FilterDefinition } from "@/components/shared/FilterConditionBuilder";
import ExplorerFilters from "@/components/explorer/ExplorerFilters";
import ExplorerChartView from "@/components/explorer/ExplorerChartView";
import RegistryFilterSection from "@/components/explorer/RegistryFilterSection";
import {
  parseDateRange,
  resolveDateRange,
  type DateRangeValue,
} from "@/lib/filters/dateRange";
import { maidsRegistry } from "@/lib/filters/registries/maidsRegistry";
import { clientsRegistry } from "@/lib/filters/registries/clientsRegistry";
import { contractsRegistry } from "@/lib/filters/registries/contractsRegistry";
import { evaluateAllFilters } from "@/lib/filters/discover";
import type { AppliedFilter, FieldRegistry } from "@/lib/filters/types";

export default function Explorer() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { categories, labelMap } = useServiceCategories();
  const [pipelineStages, setPipelineStages] = useState<string[]>([]);

  // Data
  const [maids, setMaids] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [requirements, setRequirements] = useState<any[]>([]);
  const [contracts, setContracts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // View mode
  const [viewMode, setViewMode] = useState<"table" | "chart">("table");

  // Filters — read from URL params correctly
  const [search, setSearch] = useState(params.get("search") || "");
  const [service, setService] = useState(params.get("service") || "");
  const [location, setLocation] = useState(params.get("location") || "");
  const [pipeline, setPipeline] = useState(params.get("pipeline") || "");
  const [contractStatus, setContractStatus] = useState(params.get("contractStatus") || "");
  const [tab, setTab] = useState(params.get("tab") || "clients");

  // Canonical operational date range (preset/custom + optional compare).
  // Backwards-compat with legacy ?from=&to= URL params from Genie/Floating links.
  const [dateRange, setDateRange] = useState<DateRangeValue | null>(() => {
    const r = params.get("range");
    if (r) return parseDateRange(r);
    const fromParam = params.get("from");
    const toParam = params.get("to");
    if (fromParam && toParam) return { preset: "custom", from: fromParam, to: toParam };
    if (toParam) {
      // Legacy "expiring within N days" pattern — open-ended from today.
      const today = new Date().toISOString().split("T")[0];
      return { preset: "custom", from: today, to: toParam };
    }
    return null;
  });

  // Advanced conditions — seed from URL params (e.g. Genie commands)
  const [advancedConditions, setAdvancedConditions] = useState<FilterCondition[]>(() => {
    const budgetMin = params.get("advBudgetMin");
    if (budgetMin) {
      return [{ id: crypto.randomUUID(), type: "budget", label: "Budget Range", value: { min: budgetMin, max: "" } }];
    }
    return [];
  });

  // Phase C.3.2 — registry-driven filters, scoped per tab.
  const REGISTRY_MAP: Record<string, FieldRegistry | undefined> = {
    clients: clientsRegistry,
    maids: maidsRegistry,
    contracts: contractsRegistry,
    requirements: undefined, // no registry yet — picker hidden on this tab
  };
  const [registryFiltersByTab, setRegistryFiltersByTab] = useState<Record<string, AppliedFilter[]>>({
    clients: [], maids: [], contracts: [], requirements: [],
  });
  const currentRegistry = REGISTRY_MAP[tab];
  const currentRegistryFilters = registryFiltersByTab[tab] ?? [];
  const setCurrentRegistryFilters = (next: AppliedFilter[]) =>
    setRegistryFiltersByTab((prev) => ({ ...prev, [tab]: next }));

  const advancedDefinitions: FilterDefinition[] = useMemo(() => [
    {
      type: "budget",
      label: "Budget Range",
      icon: "💰",
      render: "range",
    },
    {
      type: "work_type",
      label: "Work Type",
      icon: "⏱️",
      render: "select",
      options: [
        { value: "full_time", label: "Full Time" },
        { value: "part_time", label: "Part Time" },
        { value: "live_in", label: "Live In" },
      ],
    },
    {
      type: "status",
      label: "Status",
      icon: "📌",
      render: "select",
      options: [
        { value: "active", label: "Active" },
        { value: "open", label: "Open" },
        { value: "inactive", label: "Inactive" },
        { value: "blacklisted", label: "Blacklisted" },
      ],
    },
    {
      type: "experience",
      label: "Experience (yrs)",
      icon: "📅",
      render: "range",
    },
  ], []);

  // Fetch data + pipeline stages
  useEffect(() => {
    const load = async () => {
      const [m, c, r, ct, ps] = await Promise.all([
        supabase.from("maids").select("*").is("deleted_at", null),
        supabase.from("clients").select("*").is("deleted_at", null),
        supabase.from("client_requirements").select("*"),
        supabase.from("contracts").select("*"),
        supabase.from("pipeline_stages").select("name").order("sort_order"),
      ]);
      setMaids(m.data || []);
      setClients(c.data || []);
      setRequirements(r.data || []);
      setContracts(ct.data || []);
      setPipelineStages((ps.data || []).map((s: any) => s.name));
      setLoading(false);
    };
    load();
  }, []);

  // Helper matchers
  const matchSearch = (item: any) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return [item.name, item.client_name, item.phone, item.maid_id, item.client_id, item.location, item.work_area]
      .filter(Boolean)
      .some((v: string) => v.toLowerCase().includes(q));
  };

  const resolvedRange = useMemo(() => resolveDateRange(dateRange), [dateRange]);

  const matchDate = (dateStr: string) => {
    if (!resolvedRange) return true;
    const d = new Date(dateStr);
    if (d < resolvedRange.from) return false;
    if (d > resolvedRange.to) return false;
    return true;
  };

  // Advanced condition matchers
  const matchAdvanced = (item: any) => {
    for (const cond of advancedConditions) {
      const def = advancedDefinitions.find((d) => d.type === cond.type);
      if (!def) continue;

      if (def.render === "range") {
        const { min, max } = (cond.value || {}) as { min: string; max: string };
        if (cond.type === "budget") {
          const budget = item.budget_max || item.salary_expectation || 0;
          if (min && budget < Number(min)) return false;
          if (max && budget > Number(max)) return false;
        } else if (cond.type === "experience") {
          const exp = item.experience_years || 0;
          if (min && exp < Number(min)) return false;
          if (max && exp > Number(max)) return false;
        }
      } else if (def.render === "select") {
        if (!cond.value) continue;
        if (cond.type === "work_type" && item.work_type !== cond.value) return false;
        if (cond.type === "status" && item.status !== cond.value) return false;
      }
    }
    return true;
  };

  const fClients = useMemo(() => clients.filter((c) =>
    matchSearch(c) &&
    (!service || (c.services_needed || []).includes(service)) &&
    (!location || (c.location || "").toLowerCase().includes(location.toLowerCase())) &&
    (!pipeline || (c.pipeline_stage || "").toLowerCase() === pipeline.toLowerCase()) &&
    matchDate(c.created_at) &&
    matchAdvanced(c) &&
    evaluateAllFilters(clientsRegistry, registryFiltersByTab.clients ?? [], c)
  ), [clients, search, service, location, pipeline, dateRange, advancedConditions, registryFiltersByTab.clients]);

  const fMaids = useMemo(() => maids.filter((m) =>
    matchSearch(m) &&
    (!service || (m.services || []).includes(service)) &&
    (!location || (m.work_area || "").toLowerCase().includes(location.toLowerCase())) &&
    matchDate(m.created_at) &&
    matchAdvanced(m) &&
    evaluateAllFilters(maidsRegistry, registryFiltersByTab.maids ?? [], m)
  ), [maids, search, service, location, dateRange, advancedConditions, registryFiltersByTab.maids]);

  const fReqs = useMemo(() => requirements.filter((r) =>
    (!service || r.service_type === service) &&
    (!location || (r.location || "").toLowerCase().includes(location.toLowerCase())) &&
    (!pipeline || (r.pipeline_stage || "").toLowerCase() === pipeline.toLowerCase()) &&
    matchDate(r.created_at) &&
    matchAdvanced(r)
  ), [requirements, service, location, pipeline, dateRange, advancedConditions]);

  const fContracts = useMemo(() => contracts.filter((c) =>
    (!contractStatus || (c.status || "").toLowerCase() === contractStatus.toLowerCase()) &&
    matchDate(c.created_at) &&
    matchAdvanced(c) &&
    evaluateAllFilters(contractsRegistry, registryFiltersByTab.contracts ?? [], c)
  ), [contracts, contractStatus, dateRange, advancedConditions, registryFiltersByTab.contracts]);

  const clearFilters = () => {
    setSearch(""); setService(""); setLocation(""); setPipeline("");
    setContractStatus(""); setDateRange(null);
    setAdvancedConditions([]);
    setRegistryFiltersByTab({ clients: [], maids: [], contracts: [], requirements: [] });
  };

  const registryFilterCount = Object.values(registryFiltersByTab).reduce((n, arr) => n + arr.length, 0);
  const hasFilters = !!(search || service || location || pipeline || contractStatus || dateRange || advancedConditions.length > 0 || registryFilterCount > 0);

  if (loading) return <AppLayout><div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div></AppLayout>;

  const clientMap = Object.fromEntries(clients.map((c) => [c.id, c.client_name]));
  const maidMap = Object.fromEntries(maids.map((m) => [m.id, m.name]));

  return (
    <AppLayout>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground">Filters</h2>
          <p className="text-xs text-muted-foreground">Operational cross-entity search &amp; advanced querying</p>
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-border p-0.5">
          <Button
            variant={viewMode === "table" ? "secondary" : "ghost"}
            size="sm"
            className="h-7 px-2"
            onClick={() => setViewMode("table")}
          >
            <Table2 className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant={viewMode === "chart" ? "secondary" : "ghost"}
            size="sm"
            className="h-7 px-2"
            onClick={() => setViewMode("chart")}
          >
            <BarChart3 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="mb-4 p-3">
        <ExplorerFilters
          search={search} setSearch={setSearch}
          service={service} setService={setService}
          location={location} setLocation={setLocation}
          pipeline={pipeline} setPipeline={setPipeline}
          contractStatus={contractStatus} setContractStatus={setContractStatus}
          dateRange={dateRange} setDateRange={setDateRange}
          clearFilters={clearFilters} hasFilters={hasFilters}
          categories={categories} pipelineStages={pipelineStages}
          advancedConditions={advancedConditions}
          setAdvancedConditions={setAdvancedConditions}
          advancedDefinitions={advancedDefinitions}
        />
        {currentRegistry && (
          <div className="mt-3 border-t border-border/60 pt-3">
            <RegistryFilterSection
              registry={currentRegistry}
              filters={currentRegistryFilters}
              onChange={setCurrentRegistryFilters}
            />
          </div>
        )}
      </Card>

      {/* Data Tabs */}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="clients">Clients ({fClients.length})</TabsTrigger>
          <TabsTrigger value="maids">Maids ({fMaids.length})</TabsTrigger>
          <TabsTrigger value="requirements">Requirements ({fReqs.length})</TabsTrigger>
          <TabsTrigger value="contracts">Contracts ({fContracts.length})</TabsTrigger>
        </TabsList>

        {viewMode === "chart" ? (
          <div className="mt-4">
            <ExplorerChartView
              tab={tab}
              clients={fClients}
              maids={fMaids}
              requirements={fReqs}
              contracts={fContracts}
              labelMap={labelMap}
              pipelineStages={pipelineStages}
            />
          </div>
        ) : (
          <>
            <TabsContent value="clients">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>Services</TableHead>
                    <TableHead>Pipeline</TableHead>
                    <TableHead>Created</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fClients.slice(0, 100).map((c) => (
                    <TableRow key={c.id} className="cursor-pointer hover:bg-muted/50" onClick={() => navigate(`/client/${c.id}`)}>
                      <TableCell className="text-xs font-mono">{c.client_id || "–"}</TableCell>
                      <TableCell className="font-medium text-sm">{c.client_name}</TableCell>
                      <TableCell className="text-xs">{c.phone}</TableCell>
                      <TableCell className="text-xs">{c.location}</TableCell>
                      <TableCell className="text-xs">{(c.services_needed || []).map((s: string) => labelMap[s] || s).join(", ")}</TableCell>
                      <TableCell><Badge variant="outline" className="text-xs">{c.pipeline_stage || "–"}</Badge></TableCell>
                      <TableCell className="text-xs">{format(new Date(c.created_at), "dd MMM yy")}</TableCell>
                    </TableRow>
                  ))}
                  {fClients.length === 0 && (
                    <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground text-sm py-8">No clients found</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </TabsContent>

            <TabsContent value="maids">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Work Area</TableHead>
                    <TableHead>Services</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Created</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fMaids.slice(0, 100).map((m) => (
                    <TableRow key={m.id} className="cursor-pointer hover:bg-muted/50" onClick={() => navigate(`/maid/${m.id}`)}>
                      <TableCell className="text-xs font-mono">{m.maid_id || "–"}</TableCell>
                      <TableCell className="font-medium text-sm">{m.name}</TableCell>
                      <TableCell className="text-xs">{m.phone}</TableCell>
                      <TableCell className="text-xs">{m.work_area}</TableCell>
                      <TableCell className="text-xs">{(m.services || []).map((s: string) => labelMap[s] || s).join(", ")}</TableCell>
                      <TableCell><Badge variant="outline" className="text-xs capitalize">{m.status}</Badge></TableCell>
                      <TableCell className="text-xs">{format(new Date(m.created_at), "dd MMM yy")}</TableCell>
                    </TableRow>
                  ))}
                  {fMaids.length === 0 && (
                    <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground text-sm py-8">No maids found</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </TabsContent>

            <TabsContent value="requirements">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Client</TableHead>
                    <TableHead>Service</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>Work Type</TableHead>
                    <TableHead>Budget</TableHead>
                    <TableHead>Pipeline</TableHead>
                    <TableHead>Created</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fReqs.slice(0, 100).map((r) => (
                    <TableRow key={r.id} className="cursor-pointer hover:bg-muted/50" onClick={() => navigate(`/client/${r.client_id}`)}>
                      <TableCell className="text-sm">{clientMap[r.client_id] || "–"}</TableCell>
                      <TableCell className="text-xs">{labelMap[r.service_type] || r.service_type}</TableCell>
                      <TableCell className="text-xs">{r.location}</TableCell>
                      <TableCell className="text-xs capitalize">{r.work_type?.replace("_", " ")}</TableCell>
                      <TableCell className="text-xs">₹{r.budget_min}–{r.budget_max}</TableCell>
                      <TableCell><Badge variant="outline" className="text-xs">{r.pipeline_stage || "Fresh"}</Badge></TableCell>
                      <TableCell className="text-xs">{format(new Date(r.created_at), "dd MMM yy")}</TableCell>
                    </TableRow>
                  ))}
                  {fReqs.length === 0 && (
                    <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground text-sm py-8">No requirements found</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </TabsContent>

            <TabsContent value="contracts">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Client</TableHead>
                    <TableHead>Maid</TableHead>
                    <TableHead>Start</TableHead>
                    <TableHead>End</TableHead>
                    <TableHead>Fee</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fContracts.slice(0, 100).map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="text-sm">{clientMap[c.client_id] || "–"}</TableCell>
                      <TableCell className="text-sm">{maidMap[c.maid_id] || "–"}</TableCell>
                      <TableCell className="text-xs">{c.start_date ? format(new Date(c.start_date), "dd MMM yy") : "–"}</TableCell>
                      <TableCell className="text-xs">{c.end_date ? format(new Date(c.end_date), "dd MMM yy") : "–"}</TableCell>
                      <TableCell className="text-xs">₹{(c.total_fee || 0).toLocaleString()}</TableCell>
                      <TableCell><Badge variant="outline" className="text-xs capitalize">{c.status || "active"}</Badge></TableCell>
                    </TableRow>
                  ))}
                  {fContracts.length === 0 && (
                    <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground text-sm py-8">No contracts found</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </TabsContent>
          </>
        )}
      </Tabs>
    </AppLayout>
  );
}
