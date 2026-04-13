import { useState, useEffect, useMemo } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { CalendarIcon, Search, X, Loader2 } from "lucide-react";
import { format, subDays } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useServiceCategories } from "@/hooks/useServiceCategories";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card } from "@/components/ui/card";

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

  // Filters from URL params
  const [search, setSearch] = useState(params.get("search") || "");
  const [service, setService] = useState(params.get("service") || "");
  const [location, setLocation] = useState(params.get("location") || "");
  const [pipeline, setPipeline] = useState(params.get("pipeline") || "");
  const [contractStatus, setContractStatus] = useState(params.get("contractStatus") || "");
  const [tab, setTab] = useState(params.get("tab") || "clients");
  const [dateFrom, setDateFrom] = useState<Date | undefined>(
    params.get("from") ? new Date(params.get("from")!) : undefined
  );
  const [dateTo, setDateTo] = useState<Date | undefined>(
    params.get("to") ? new Date(params.get("to")!) : undefined
  );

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

  const matchSearch = (item: any) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return [item.name, item.client_name, item.phone, item.maid_id, item.client_id, item.location, item.work_area]
      .filter(Boolean)
      .some((v: string) => v.toLowerCase().includes(q));
  };

  const matchDate = (dateStr: string) => {
    if (!dateFrom && !dateTo) return true;
    const d = new Date(dateStr);
    if (dateFrom && d < dateFrom) return false;
    if (dateTo && d > new Date(dateTo.getTime() + 86400000)) return false;
    return true;
  };

  const fClients = useMemo(() => clients.filter((c) =>
    matchSearch(c) &&
    (!service || (c.services_needed || []).includes(service)) &&
    (!location || (c.location || "").toLowerCase().includes(location.toLowerCase())) &&
    (!pipeline || (c.pipeline_stage || "").toLowerCase() === pipeline.toLowerCase()) &&
    matchDate(c.created_at)
  ), [clients, search, service, location, pipeline, dateFrom, dateTo]);

  const fMaids = useMemo(() => maids.filter((m) =>
    matchSearch(m) &&
    (!service || (m.services || []).includes(service)) &&
    (!location || (m.work_area || "").toLowerCase().includes(location.toLowerCase())) &&
    matchDate(m.created_at)
  ), [maids, search, service, location, dateFrom, dateTo]);

  const fReqs = useMemo(() => requirements.filter((r) =>
    (!service || r.service_type === service) &&
    (!location || (r.location || "").toLowerCase().includes(location.toLowerCase())) &&
    (!pipeline || (r.pipeline_stage || "").toLowerCase() === pipeline.toLowerCase()) &&
    matchDate(r.created_at)
  ), [requirements, search, service, location, pipeline, dateFrom, dateTo]);

  const fContracts = useMemo(() => contracts.filter((c) =>
    (!contractStatus || (c.status || "").toLowerCase() === contractStatus.toLowerCase()) &&
    matchDate(c.created_at)
  ), [contracts, contractStatus, dateFrom, dateTo]);

  const clearFilters = () => {
    setSearch(""); setService(""); setLocation(""); setPipeline("");
    setContractStatus(""); setDateFrom(undefined); setDateTo(undefined);
  };

  const hasFilters = search || service || location || pipeline || contractStatus || dateFrom || dateTo;

  if (loading) return <AppLayout><div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div></AppLayout>;

  // Client name lookup for contracts
  const clientMap = Object.fromEntries(clients.map((c) => [c.id, c.client_name]));
  const maidMap = Object.fromEntries(maids.map((m) => [m.id, m.name]));

  return (
    <AppLayout>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-xl font-bold text-foreground">Explorer</h2>
        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={clearFilters} className="text-xs">
            <X className="mr-1 h-3 w-3" /> Clear All
          </Button>
        )}
      </div>

      {/* Filters */}
      <Card className="mb-4 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search name / phone / ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8 w-52 pl-7 text-xs"
            />
          </div>

          <Input
            placeholder="Location..."
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="h-8 w-36 text-xs"
          />

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="h-8 text-xs gap-1">
                <CalendarIcon className="h-3 w-3" />
                {dateFrom ? format(dateFrom, "dd MMM") : "From"} – {dateTo ? format(dateTo, "dd MMM") : "To"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="range"
                selected={{ from: dateFrom, to: dateTo }}
                onSelect={(range) => {
                  setDateFrom(range?.from);
                  setDateTo(range?.to);
                }}
                numberOfMonths={2}
                className="p-3 pointer-events-auto"
              />
            </PopoverContent>
          </Popover>
        </div>

        {/* Service filter chips */}
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Badge
            variant={!service ? "default" : "outline"}
            className="cursor-pointer text-xs"
            onClick={() => setService("")}
          >All Services</Badge>
          {categories.map((svc) => (
            <Badge
              key={svc.key}
              variant={service === svc.key ? "default" : "outline"}
              className="cursor-pointer text-xs"
              onClick={() => setService(service === svc.key ? "" : svc.key)}
            >{svc.icon} {svc.label}</Badge>
          ))}
        </div>

        {/* Pipeline + Contract Status */}
        <div className="mt-2 flex flex-wrap gap-1.5">
          <span className="text-[10px] text-muted-foreground self-center mr-1">Pipeline:</span>
          <Badge
            variant={!pipeline ? "default" : "outline"}
            className="cursor-pointer text-xs"
            onClick={() => setPipeline("")}
          >All</Badge>
          {pipelineStages.map((stage) => (
            <Badge
              key={stage}
              variant={pipeline.toLowerCase() === stage.toLowerCase() ? "default" : "outline"}
              className="cursor-pointer text-xs"
              onClick={() => setPipeline(pipeline.toLowerCase() === stage.toLowerCase() ? "" : stage)}
            >{stage}</Badge>
          ))}

          <span className="text-[10px] text-muted-foreground self-center ml-3 mr-1">Contract:</span>
          {["active", "completed", "cancelled"].map((s) => (
            <Badge
              key={s}
              variant={contractStatus === s ? "default" : "outline"}
              className="cursor-pointer text-xs capitalize"
              onClick={() => setContractStatus(contractStatus === s ? "" : s)}
            >{s}</Badge>
          ))}
        </div>
      </Card>

      {/* Data Tabs */}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="clients">Clients ({fClients.length})</TabsTrigger>
          <TabsTrigger value="maids">Maids ({fMaids.length})</TabsTrigger>
          <TabsTrigger value="requirements">Requirements ({fReqs.length})</TabsTrigger>
          <TabsTrigger value="contracts">Contracts ({fContracts.length})</TabsTrigger>
        </TabsList>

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
      </Tabs>
    </AppLayout>
  );
}
