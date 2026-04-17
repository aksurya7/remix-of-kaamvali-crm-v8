import { useState, useEffect, useMemo, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { differenceInDays, format } from "date-fns";

export interface TaskItem {
  id: string;
  type: "follow_up" | "payment" | "renewal" | "trial" | "replacement" | "profile_sent" | "call" | "custom";
  title: string;
  subtitle: string;
  priority: "urgent" | "normal" | "low";
  link: string;
  clientName: string;
  clientPhone?: string;
  meta?: string;
  createdAt: string;
  source: "auto" | "manual";
  manualTaskId?: string;
  dueDate?: string;
  reminderAt?: string;
  reminderOption?: string;
  isOverdue?: boolean;
}

export function useTasksData() {
  const [loading, setLoading] = useState(true);
  const [clients, setClients] = useState<any[]>([]);
  const [requirements, setRequirements] = useState<any[]>([]);
  const [contracts, setContracts] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [shares, setShares] = useState<any[]>([]);
  const [maids, setMaids] = useState<any[]>([]);
  const [replacements, setReplacements] = useState<any[]>([]);
  const [manualTasks, setManualTasks] = useState<any[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = useCallback(() => setRefreshKey((k) => k + 1), []);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const [cl, rq, ct, py, sh, md, rr, mt] = await Promise.all([
        supabase.from("clients").select("id, client_name, phone, location, pipeline_stage, created_at, updated_at, last_activity_at").is("deleted_at", null),
        supabase.from("client_requirements").select("id, client_id, service_type, pipeline_stage, updated_at, created_at"),
        supabase.from("contracts").select("id, client_id, maid_id, status, total_fee, end_date, start_date, created_at"),
        supabase.from("contract_payments").select("contract_id, amount"),
        supabase.from("profile_shares").select("id, client_id, maid_id, status, updated_at, created_at"),
        supabase.from("maids").select("id, name").is("deleted_at", null),
        supabase.from("replacement_requests").select("id, client_id, current_maid_id, status, priority, created_at, updated_at").in("status", ["open", "searching"]),
        supabase.from("manual_tasks").select("*").eq("status", "open"),
      ]);
      setClients(cl.data || []);
      setRequirements(rq.data || []);
      setContracts(ct.data || []);
      setPayments(py.data || []);
      setShares(sh.data || []);
      setMaids(md.data || []);
      setReplacements(rr.data || []);
      setManualTasks(mt.data || []);
      setLoading(false);
    };
    load();
  }, [refreshKey]);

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

  const paidPerContract = useMemo(() => {
    const m: Record<string, number> = {};
    payments.forEach((p) => {
      m[p.contract_id] = (m[p.contract_id] || 0) + (p.amount || 0);
    });
    return m;
  }, [payments]);

  const tasks = useMemo(() => {
    const now = new Date();
    const items: TaskItem[] = [];

    // RULE 1: No activity for 2+ days
    clients.forEach((client) => {
      const lastActivity = client.last_activity_at || client.updated_at || client.created_at;
      const daysSince = differenceInDays(now, new Date(lastActivity));
      if (daysSince >= 2 && !["lost", "closed", "hired"].includes((client.pipeline_stage || "").toLowerCase())) {
        items.push({
          id: `followup-${client.id}`, type: "follow_up", source: "auto",
          title: `Follow-up required`, subtitle: `No activity for ${daysSince} days`,
          priority: daysSince >= 5 ? "urgent" : daysSince >= 3 ? "normal" : "low",
          link: `/client/${client.id}`, clientName: client.client_name, clientPhone: client.phone,
          meta: client.location, createdAt: lastActivity,
        });
      }
    });

    // RULE 2: Profile Sent + no update for 1 day
    shares.filter((s) => s.status === "shared").forEach((share) => {
      const daysSince = differenceInDays(now, new Date(share.created_at));
      if (daysSince >= 1) {
        const cl = clientMap[share.client_id];
        const md = maidMap[share.maid_id];
        items.push({
          id: `pending-${share.id}`, type: "profile_sent", source: "auto",
          title: `Waiting response`, subtitle: `Profile of ${md?.name || "Maid"} sent ${daysSince}d ago — no update`,
          priority: daysSince >= 3 ? "urgent" : "normal",
          link: `/client/${share.client_id}`, clientName: cl?.client_name || "Client", clientPhone: cl?.phone,
          createdAt: share.created_at,
        });
      }
    });

    // RULE 3: Trial stage → task after 2 days
    requirements.filter((r) => (r.pipeline_stage || "").toLowerCase() === "trial").forEach((req) => {
      const daysSince = differenceInDays(now, new Date(req.updated_at || req.created_at));
      if (daysSince >= 2) {
        const cl = clientMap[req.client_id];
        items.push({
          id: `trial-${req.id}`, type: "trial", source: "auto",
          title: `Trial follow-up`, subtitle: `Trial ongoing for ${daysSince} days — check status`,
          priority: "urgent", link: `/client/${req.client_id}`,
          clientName: cl?.client_name || "Client", clientPhone: cl?.phone, createdAt: req.updated_at,
        });
      }
    });

    // RULE 4: Replacement open > 1 day
    replacements.forEach((rr) => {
      const daysSince = differenceInDays(now, new Date(rr.created_at));
      if (daysSince >= 1) {
        const cl = clientMap[rr.client_id];
        items.push({
          id: `replacement-${rr.id}`, type: "replacement", source: "auto",
          title: `Replacement pending`, subtitle: `Open for ${daysSince} days — ${rr.status}`,
          priority: "urgent", link: `/client/${rr.client_id}`,
          clientName: cl?.client_name || "Client", clientPhone: cl?.phone, createdAt: rr.created_at,
        });
      }
    });

    // Renewal reminders
    contracts.forEach((contract) => {
      if (contract.status !== "active" || !contract.end_date) return;
      const daysUntil = differenceInDays(new Date(contract.end_date), now);
      if (daysUntil <= 7 && daysUntil >= -3) {
        const cl = clientMap[contract.client_id]; const md = maidMap[contract.maid_id];
        items.push({
          id: `renewal-${contract.id}`, type: "renewal", source: "auto",
          title: `Renewal pending`,
          subtitle: daysUntil <= 0 ? `Expired ${Math.abs(daysUntil)} days ago` : `Expires in ${daysUntil} days (${format(new Date(contract.end_date), "dd MMM")})`,
          priority: daysUntil <= 3 ? "urgent" : "normal",
          link: `/client/${contract.client_id}`, clientName: cl?.client_name || "Client", clientPhone: cl?.phone,
          meta: md?.name, createdAt: contract.created_at,
        });
      }
    });

    // Payment reminders
    contracts.forEach((contract) => {
      if (!["active", "completed"].includes(contract.status || "")) return;
      const totalFee = contract.total_fee || 0;
      if (totalFee <= 0) return;
      const paid = paidPerContract[contract.id] || 0;
      const remaining = totalFee - paid;
      if (remaining > 0) {
        const cl = clientMap[contract.client_id];
        items.push({
          id: `payment-${contract.id}`, type: "payment", source: "auto",
          title: `Payment pending`, subtitle: `₹${remaining.toLocaleString()} remaining of ₹${totalFee.toLocaleString()}`,
          priority: paid === 0 ? "urgent" : "normal",
          link: `/client/${contract.client_id}`, clientName: cl?.client_name || "Client", clientPhone: cl?.phone,
          meta: paid === 0 ? "Unpaid" : "Partial", createdAt: contract.created_at,
        });
      }
    });

    // Manual tasks (support all entity types)
    manualTasks.forEach((mt) => {
      const entityType = mt.entity_type || "client";
      const entityId = mt.entity_id || mt.client_id;
      let entityName = "General";
      let entityPhone: string | undefined;
      let link = "/tasks";
      if (entityType === "client" && entityId) {
        const cl = clientMap[entityId];
        entityName = cl?.client_name || "Client";
        entityPhone = cl?.phone;
        link = `/client/${entityId}`;
      } else if (entityType === "maid" && entityId) {
        const md = maidMap[entityId];
        entityName = md?.name || "Maid";
        link = `/maid/${entityId}`;
      } else if (entityType === "contract" && entityId) {
        entityName = "Contract";
        link = `/contracts`;
      }
      items.push({
        id: `manual-${mt.id}`, type: (mt.reminder_category || mt.task_type) as any, source: "manual",
        manualTaskId: mt.id,
        title: mt.title, subtitle: mt.notes || "Manual task",
        priority: mt.priority as any,
        link, clientName: entityName, clientPhone: entityPhone,
        dueDate: mt.due_date, createdAt: mt.created_at,
        reminderAt: mt.reminder_at, reminderOption: mt.reminder_option,
        isOverdue: mt.is_overdue,
      });
    });

    // Sort: urgent first, then normal, then low
    const priorityOrder: Record<string, number> = { urgent: 0, normal: 1, low: 2 };
    items.sort((a, b) => (priorityOrder[a.priority] ?? 2) - (priorityOrder[b.priority] ?? 2));
    return items;
  }, [clients, contracts, shares, requirements, replacements, manualTasks, clientMap, maidMap, paidPerContract]);

  return { loading, tasks, clients, refresh };
}
