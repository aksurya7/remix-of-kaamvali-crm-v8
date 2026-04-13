import { useState, useEffect, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, Clock, Wallet, RefreshCw, ChevronRight, Bell, CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { differenceInDays, format } from "date-fns";

interface TaskItem {
  id: string;
  type: "follow_up" | "payment" | "renewal";
  title: string;
  subtitle: string;
  urgency: "high" | "medium" | "low";
  link: string;
  meta?: string;
}

export default function Tasks() {
  const [searchParams] = useSearchParams();
  const defaultTab = searchParams.get("tab") || "all";
  const [loading, setLoading] = useState(true);
  const [clients, setClients] = useState<any[]>([]);
  const [requirements, setRequirements] = useState<any[]>([]);
  const [contracts, setContracts] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [shares, setShares] = useState<any[]>([]);
  const [activityLogs, setActivityLogs] = useState<any[]>([]);
  const [maids, setMaids] = useState<any[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    const load = async () => {
      const [cl, rq, ct, py, sh, al, md] = await Promise.all([
        supabase.from("clients").select("id, client_name, phone, location, pipeline_stage, created_at, updated_at").is("deleted_at", null),
        supabase.from("client_requirements").select("id, client_id, service_type, pipeline_stage, updated_at, created_at"),
        supabase.from("contracts").select("id, client_id, maid_id, status, total_fee, end_date, start_date, created_at"),
        supabase.from("contract_payments").select("contract_id, amount"),
        supabase.from("profile_shares").select("id, client_id, maid_id, status, updated_at, created_at"),
        supabase.from("activity_logs").select("related_entity_id, related_entity_type, created_at").order("created_at", { ascending: false }).limit(1000),
        supabase.from("maids").select("id, name").is("deleted_at", null),
      ]);
      setClients(cl.data || []);
      setRequirements(rq.data || []);
      setContracts(ct.data || []);
      setPayments(py.data || []);
      setShares(sh.data || []);
      setActivityLogs(al.data || []);
      setMaids(md.data || []);
      setLoading(false);
    };
    load();
  }, []);

  const clientMap = useMemo(() => {
    const m: Record<string, any> = {};
    clients.forEach((c) => (m[c.id] = c));
    return m;
  }, [clients]);

  const maidMap = useMemo(() => {
    const m: Record<string, any> = {};
    maids.forEach((md) => (m[md.id] = md));
    return m;
  }, [maids]);

  // Payment totals per contract
  const paidPerContract = useMemo(() => {
    const m: Record<string, number> = {};
    payments.forEach((p) => {
      m[p.contract_id] = (m[p.contract_id] || 0) + (p.amount || 0);
    });
    return m;
  }, [payments]);

  // Last activity per client
  const lastActivityPerClient = useMemo(() => {
    const m: Record<string, string> = {};
    activityLogs.forEach((log) => {
      if (log.related_entity_type === "client" && log.related_entity_id) {
        if (!m[log.related_entity_id]) m[log.related_entity_id] = log.created_at;
      }
    });
    return m;
  }, [activityLogs]);

  const tasks = useMemo(() => {
    const now = new Date();
    const items: TaskItem[] = [];

    // 1. Follow-up required: clients with no activity for 2+ days
    clients.forEach((client) => {
      const lastActivity = lastActivityPerClient[client.id] || client.updated_at || client.created_at;
      const daysSince = differenceInDays(now, new Date(lastActivity));
      if (daysSince >= 2 && !["lost", "closed"].includes((client.pipeline_stage || "").toLowerCase())) {
        items.push({
          id: `followup-${client.id}`,
          type: "follow_up",
          title: `Follow-up required: ${client.client_name}`,
          subtitle: `No activity for ${daysSince} days`,
          urgency: daysSince >= 5 ? "high" : daysSince >= 3 ? "medium" : "low",
          link: `/client/${client.id}`,
          meta: client.location,
        });
      }
    });

    // 2. Pending response: profiles shared but no status update
    const sharedPending = shares.filter((s) => s.status === "shared");
    sharedPending.forEach((share) => {
      const daysSince = differenceInDays(now, new Date(share.created_at));
      if (daysSince >= 1) {
        const cl = clientMap[share.client_id];
        const md = maidMap[share.maid_id];
        items.push({
          id: `pending-${share.id}`,
          type: "follow_up",
          title: `Pending response: ${cl?.client_name || "Client"}`,
          subtitle: `Profile of ${md?.name || "Maid"} sent ${daysSince} days ago — no update`,
          urgency: daysSince >= 3 ? "high" : "medium",
          link: `/client/${share.client_id}`,
        });
      }
    });

    // 3. Renewal reminders: contracts expiring within 7 days
    contracts.forEach((contract) => {
      if (contract.status !== "active" || !contract.end_date) return;
      const daysUntil = differenceInDays(new Date(contract.end_date), now);
      if (daysUntil <= 7 && daysUntil >= -3) {
        const cl = clientMap[contract.client_id];
        const md = maidMap[contract.maid_id];
        items.push({
          id: `renewal-${contract.id}`,
          type: "renewal",
          title: `Renewal pending: ${cl?.client_name || "Client"}`,
          subtitle: daysUntil <= 0
            ? `Contract expired ${Math.abs(daysUntil)} days ago`
            : `Contract expires in ${daysUntil} days (${format(new Date(contract.end_date), "dd MMM")})`,
          urgency: daysUntil <= 3 ? "high" : "medium",
          link: `/client/${contract.client_id}`,
          meta: md?.name,
        });
      }
    });

    // 4. Payment reminders: unpaid or partial
    contracts.forEach((contract) => {
      if (!["active", "completed"].includes(contract.status || "")) return;
      const totalFee = contract.total_fee || 0;
      if (totalFee <= 0) return;
      const paid = paidPerContract[contract.id] || 0;
      const remaining = totalFee - paid;
      if (remaining > 0) {
        const cl = clientMap[contract.client_id];
        items.push({
          id: `payment-${contract.id}`,
          type: "payment",
          title: `Payment pending: ${cl?.client_name || "Client"}`,
          subtitle: `₹${remaining.toLocaleString()} remaining of ₹${totalFee.toLocaleString()}`,
          urgency: paid === 0 ? "high" : "medium",
          link: `/client/${contract.client_id}`,
          meta: paid === 0 ? "Unpaid" : "Partial",
        });
      }
    });

    // Sort: high first, then medium, then low
    const urgencyOrder = { high: 0, medium: 1, low: 2 };
    items.sort((a, b) => urgencyOrder[a.urgency] - urgencyOrder[b.urgency]);
    return items;
  }, [clients, contracts, shares, lastActivityPerClient, clientMap, maidMap, paidPerContract]);

  const followUps = tasks.filter((t) => t.type === "follow_up");
  const renewals = tasks.filter((t) => t.type === "renewal");
  const paymentTasks = tasks.filter((t) => t.type === "payment");

  const urgencyColor = (u: string) =>
    u === "high" ? "destructive" : u === "medium" ? "default" : "secondary";

  const typeIcon = (t: string) =>
    t === "follow_up" ? <Clock className="h-4 w-4 text-orange-500" /> :
    t === "renewal" ? <RefreshCw className="h-4 w-4 text-blue-500" /> :
    <Wallet className="h-4 w-4 text-green-500" />;

  const TaskList = ({ items }: { items: TaskItem[] }) => (
    items.length === 0 ? (
      <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
        <CheckCircle2 className="h-10 w-10 mb-2 text-green-500" />
        <p className="text-sm font-medium">All clear! No pending tasks.</p>
      </div>
    ) : (
      <div className="space-y-1">
        {items.map((task) => (
          <button
            key={task.id}
            onClick={() => navigate(task.link)}
            className="flex w-full items-center gap-3 rounded-lg border border-border bg-card px-4 py-3 text-left hover:bg-accent transition-colors"
          >
            {typeIcon(task.type)}
            <div className="flex-1 min-w-0">
              <div className="font-medium text-sm text-foreground truncate">{task.title}</div>
              <div className="text-xs text-muted-foreground truncate">{task.subtitle}</div>
            </div>
            {task.meta && (
              <span className="text-xs text-muted-foreground shrink-0 hidden sm:block">{task.meta}</span>
            )}
            <Badge variant={urgencyColor(task.urgency)} className="shrink-0 text-[10px]">
              {task.urgency}
            </Badge>
            <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
          </button>
        ))}
      </div>
    )
  );

  if (loading) {
    return (
      <AppLayout>
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold text-foreground">Tasks</h2>
          {tasks.length > 0 && (
            <Badge variant="destructive" className="text-xs">{tasks.length}</Badge>
          )}
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-3 mb-4">
        <div className="rounded-lg border border-border bg-card p-3 text-center">
          <div className="text-2xl font-bold text-orange-500">{followUps.length}</div>
          <div className="text-xs text-muted-foreground">Follow-ups</div>
        </div>
        <div className="rounded-lg border border-border bg-card p-3 text-center">
          <div className="text-2xl font-bold text-green-500">{paymentTasks.length}</div>
          <div className="text-xs text-muted-foreground">Payments</div>
        </div>
        <div className="rounded-lg border border-border bg-card p-3 text-center">
          <div className="text-2xl font-bold text-blue-500">{renewals.length}</div>
          <div className="text-xs text-muted-foreground">Renewals</div>
        </div>
      </div>

      <Tabs defaultValue={defaultTab}>
        <TabsList>
          <TabsTrigger value="all">All ({tasks.length})</TabsTrigger>
          <TabsTrigger value="follow_up">Follow-ups ({followUps.length})</TabsTrigger>
          <TabsTrigger value="payment">Payments ({paymentTasks.length})</TabsTrigger>
          <TabsTrigger value="renewal">Renewals ({renewals.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="all"><TaskList items={tasks} /></TabsContent>
        <TabsContent value="follow_up"><TaskList items={followUps} /></TabsContent>
        <TabsContent value="payment"><TaskList items={paymentTasks} /></TabsContent>
        <TabsContent value="renewal"><TaskList items={renewals} /></TabsContent>
      </Tabs>
    </AppLayout>
  );
}
