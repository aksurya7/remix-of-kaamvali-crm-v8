import { useState, useEffect, useMemo } from "react";
import AppLayout from "@/components/layout/AppLayout";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Download, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { exportAllToExcel } from "@/lib/exportUtils";
import { logActivity } from "@/lib/activityLogger";
import { subDays, isWithinInterval, startOfDay, endOfDay, differenceInDays } from "date-fns";
import { useServiceCategories } from "@/hooks/useServiceCategories";
import DashboardFilters, { DashboardFilterState } from "@/components/dashboard/DashboardFilters";
import OverviewTab from "@/components/dashboard/OverviewTab";
import ClientTab from "@/components/dashboard/ClientTab";
import MaidTab from "@/components/dashboard/MaidTab";
import InsightsTab from "@/components/dashboard/InsightsTab";

export default function Dashboard() {
  const [maids, setMaids] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [requirements, setRequirements] = useState<any[]>([]);
  const [contracts, setContracts] = useState<any[]>([]);
  const [shares, setShares] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { labelMap } = useServiceCategories();

  const [filters, setFilters] = useState<DashboardFilterState>({
    dateRange: { from: subDays(new Date(), 30), to: new Date() },
    location: "",
    services: [],
  });

  const [pipelineStages, setPipelineStages] = useState<string[]>([]);
  const [totalCollected, setTotalCollected] = useState(0);
  const [pendingTaskCount, setPendingTaskCount] = useState(0);
  const [openReplacements, setOpenReplacements] = useState(0);

  useEffect(() => {
    const fetch = async () => {
      const [m, c, r, ct, s, ps, cp, sh, al, rr] = await Promise.all([
        supabase.from("maids").select("*").is("deleted_at", null),
        supabase.from("clients").select("*").is("deleted_at", null),
        supabase.from("client_requirements").select("*"),
        supabase.from("contracts").select("*"),
        supabase.from("profile_shares").select("*"),
        supabase.from("pipeline_stages").select("name").order("sort_order"),
        supabase.from("contract_payments").select("contract_id, amount"),
        supabase.from("profile_shares").select("id, client_id, status, created_at").eq("status", "shared"),
        supabase.from("activity_logs").select("related_entity_id, related_entity_type, created_at").order("created_at", { ascending: false }).limit(1000),
        supabase.from("replacement_requests").select("id, status").in("status", ["open", "searching"]),
      ]);
      setMaids(m.data || []);
      setClients(c.data || []);
      setRequirements(r.data || []);
      setContracts(ct.data || []);
      setShares(s.data || []);
      setPipelineStages((ps.data || []).map((p: any) => p.name));
      const paymentData = cp.data || [];
      setTotalCollected(paymentData.reduce((s: number, p: any) => s + (p.amount || 0), 0));

      // Compute pending task count
      const now = new Date();
      let taskCount = 0;
      const lastActivity: Record<string, string> = {};
      (al.data || []).forEach((log: any) => {
        if (log.related_entity_type === "client" && log.related_entity_id && !lastActivity[log.related_entity_id]) {
          lastActivity[log.related_entity_id] = log.created_at;
        }
      });
      // Follow-ups
      (c.data || []).forEach((cl: any) => {
        const last = lastActivity[cl.id] || cl.updated_at || cl.created_at;
        if (differenceInDays(now, new Date(last)) >= 2 && !["lost", "closed"].includes((cl.pipeline_stage || "").toLowerCase())) taskCount++;
      });
      // Shared pending
      (sh.data || []).forEach((share: any) => {
        if (differenceInDays(now, new Date(share.created_at)) >= 1) taskCount++;
      });
      // Renewals
      (ct.data || []).forEach((contract: any) => {
        if (contract.status === "active" && contract.end_date) {
          const days = differenceInDays(new Date(contract.end_date), now);
          if (days <= 7 && days >= -3) taskCount++;
        }
      });
      // Payments
      const paidMap: Record<string, number> = {};
      paymentData.forEach((p: any) => { paidMap[p.contract_id] = (paidMap[p.contract_id] || 0) + (p.amount || 0); });
      (ct.data || []).forEach((contract: any) => {
        if (["active", "completed"].includes(contract.status || "") && (contract.total_fee || 0) > 0) {
          if ((contract.total_fee || 0) - (paidMap[contract.id] || 0) > 0) taskCount++;
        }
      });
      setPendingTaskCount(taskCount);
      setOpenReplacements((rr.data || []).length);
      setLoading(false);
    };
    fetch();
  }, []);

  // Apply filters
  const inRange = (dateStr: string) => {
    try {
      return isWithinInterval(new Date(dateStr), {
        start: startOfDay(filters.dateRange.from),
        end: endOfDay(filters.dateRange.to),
      });
    } catch { return false; }
  };

  const matchLoc = (loc: string) =>
    !filters.location || loc.toLowerCase().includes(filters.location.toLowerCase());

  const matchSvc = (services: string[]) =>
    filters.services.length === 0 || filters.services.some((s) => services.includes(s));

  const fMaids = useMemo(() =>
    maids.filter((m) => matchLoc(m.work_area || "") && matchSvc(m.services || [])),
    [maids, filters.location, filters.services]
  );

  const fClients = useMemo(() =>
    clients.filter((c) => matchLoc(c.location || "") && matchSvc(c.services_needed || [])),
    [clients, filters.location, filters.services]
  );

  const fReqs = useMemo(() =>
    requirements.filter((r) => matchLoc(r.location || "") && (filters.services.length === 0 || filters.services.includes(r.service_type))),
    [requirements, filters.location, filters.services]
  );

  const fContracts = useMemo(() => contracts, [contracts]);

  // Reverse lookup: label → key for clickable charts
  const serviceLabelToKey = useMemo(() => {
    const map: Record<string, string> = {};
    Object.entries(labelMap).forEach(([k, v]) => { map[v] = k; });
    return map;
  }, [labelMap]);

  // Overview
  const totalRevenue = fContracts.reduce((s, c) => s + (c.total_fee || 0), 0);
  const rangeRevenue = fContracts.filter((c) => inRange(c.created_at)).reduce((s, c) => s + (c.total_fee || 0), 0);
  const totalHired = shares.filter((s) => s.status === "hired").length;
  const totalRejected = shares.filter((s) => s.status === "rejected").length;
  const totalLost = fReqs.filter((r) => r.pipeline_stage?.toLowerCase() === "lost").length;

  // Client tab
  const newClients = fClients.filter((c) => inRange(c.created_at)).length;
  const inPipeline = fReqs.filter((r) => !["hired", "lost", "closed"].includes((r.pipeline_stage || "").toLowerCase())).length;
  const clientHired = fReqs.filter((r) => (r.pipeline_stage || "").toLowerCase() === "hired").length;
  const clientLost = totalLost;

  const pipelineDistribution = (pipelineStages.length > 0 ? pipelineStages : ["Fresh"]).map((stage) => ({
    name: stage,
    value: fReqs.filter((r) => (r.pipeline_stage || "Fresh") === stage).length,
  }));

  // Maid tab
  const activeMaids = fMaids.filter((m) => m.status === "active").length;
  const assignedIds = new Set(fContracts.filter((c) => c.status === "active").map((c) => c.maid_id));
  const assignedMaids = fMaids.filter((m) => assignedIds.has(m.id)).length;
  const availableMaids = activeMaids - assignedMaids;

  // Service demand from requirements
  const svcDemand: Record<string, number> = {};
  fReqs.forEach((r) => { svcDemand[r.service_type] = (svcDemand[r.service_type] || 0) + 1; });
  const serviceDemand = Object.entries(svcDemand)
    .map(([k, v]) => ({ name: labelMap[k] || k, value: v }))
    .sort((a, b) => b.value - a.value);

  // Maid service distribution
  const maidSvcCounts: Record<string, number> = {};
  fMaids.forEach((m) => (m.services || []).forEach((s: string) => { maidSvcCounts[s] = (maidSvcCounts[s] || 0) + 1; }));
  const maidServiceData = Object.entries(maidSvcCounts)
    .map(([k, v]) => ({ name: labelMap[k] || k, value: v }))
    .sort((a, b) => b.value - a.value);

  // Location data
  const locCounts: Record<string, number> = {};
  fMaids.forEach((m) => {
    (m.work_area || "").split(",").map((a: string) => a.trim()).filter(Boolean)
      .forEach((a: string) => { locCounts[a] = (locCounts[a] || 0) + 1; });
  });
  const locationData = Object.entries(locCounts).sort((a, b) => b[1] - a[1]).slice(0, 10)
    .map(([name, value]) => ({ name, value }));

  // Location demand from clients
  const locDemand: Record<string, number> = {};
  fReqs.forEach((r) => {
    const loc = (r.location || "").trim();
    if (loc) locDemand[loc] = (locDemand[loc] || 0) + 1;
  });
  const locationDemand = Object.entries(locDemand).sort((a, b) => b[1] - a[1]).slice(0, 10)
    .map(([name, value]) => ({ name, value }));

  if (loading) return <AppLayout><div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div></AppLayout>;

  return (
    <AppLayout>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-xl font-bold text-foreground">Dashboard</h2>
        <Button variant="outline" size="sm" onClick={() => { exportAllToExcel(maids as any, clients as any); logActivity("data_exported", "Exported all data from Dashboard"); }}>
          <Download className="mr-1 h-3 w-3" /> Export
        </Button>
      </div>

      <DashboardFilters filters={filters} onChange={setFilters} />

      <Tabs defaultValue="overview" className="mt-2">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="clients">Clients</TabsTrigger>
          <TabsTrigger value="maids">Maids</TabsTrigger>
          <TabsTrigger value="insights">Insights</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <OverviewTab
            totalClients={fClients.length}
            activeClients={fClients.filter((c) => c.status === "open").length}
            totalMaids={fMaids.length}
            activeMaids={activeMaids}
            totalRevenue={totalRevenue}
            rangeRevenue={rangeRevenue}
            totalHired={totalHired}
            totalRejected={totalRejected}
            totalLost={totalLost}
            totalCollected={totalCollected}
            pendingPayments={totalRevenue - totalCollected}
            pendingTasks={pendingTaskCount}
            openReplacements={openReplacements}
          />
        </TabsContent>

        <TabsContent value="clients">
          <ClientTab
            newClients={newClients}
            inPipeline={inPipeline}
            hired={clientHired}
            lost={clientLost}
            pipelineDistribution={pipelineDistribution}
          />
        </TabsContent>

        <TabsContent value="maids">
          <MaidTab
            totalMaids={fMaids.length}
            activeMaids={activeMaids}
            assignedMaids={assignedMaids}
            availableMaids={availableMaids}
            serviceData={maidServiceData}
            locationData={locationData}
            serviceLabelToKey={serviceLabelToKey}
          />
        </TabsContent>

        <TabsContent value="insights">
          <InsightsTab serviceDemand={serviceDemand} locationDemand={locationDemand} serviceLabelToKey={serviceLabelToKey} />
        </TabsContent>
      </Tabs>
    </AppLayout>
  );
}
