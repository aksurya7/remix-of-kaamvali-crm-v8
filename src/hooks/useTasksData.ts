import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { differenceInDays, format } from "date-fns";

export interface TaskItem {
  id: string;
  type: "follow_up" | "payment" | "renewal" | "trial" | "replacement" | "profile_sent";
  title: string;
  subtitle: string;
  priority: "urgent" | "normal" | "low";
  link: string;
  clientName: string;
  clientPhone?: string;
  meta?: string;
  createdAt: string;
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

  useEffect(() => {
    const load = async () => {
      const [cl, rq, ct, py, sh, md, rr] = await Promise.all([
        supabase.from("clients").select("id, client_name, phone, location, pipeline_stage, created_at, updated_at, last_activity_at").is("deleted_at", null),
        supabase.from("client_requirements").select("id, client_id, service_type, pipeline_stage, updated_at, created_at"),
        supabase.from("contracts").select("id, client_id, maid_id, status, total_fee, end_date, start_date, created_at"),
        supabase.from("contract_payments").select("contract_id, amount"),
        supabase.from("profile_shares").select("id, client_id, maid_id, status, updated_at, created_at"),
        supabase.from("maids").select("id, name").is("deleted_at", null),
        supabase.from("replacement_requests").select("id, client_id, current_maid_id, status, priority, created_at, updated_at").in("status", ["open", "searching"]),
      ]);
      setClients(cl.data || []);
      setRequirements(rq.data || []);
      setContracts(ct.data || []);
      setPayments(py.data || []);
      setShares(sh.data || []);
      setMaids(md.data || []);
      setReplacements(rr.data || []);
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

    // RULE 1: No activity for 2+ days → Follow-up required
    clients.forEach((client) => {
      const lastActivity = client.last_activity_at || client.updated_at || client.created_at;
      const daysSince = differenceInDays(now, new Date(lastActivity));
      if (daysSince >= 2 && !["lost", "closed", "hired"].includes((client.pipeline_stage || "").toLowerCase())) {
        items.push({
          id: `followup-${client.id}`,
          type: "follow_up",
          title: `Follow-up required`,
          subtitle: `No activity for ${daysSince} days`,
          priority: daysSince >= 5 ? "urgent" : daysSince >= 3 ? "normal" : "low",
          link: `/client/${client.id}`,
          clientName: client.client_name,
          clientPhone: client.phone,
          meta: client.location,
          createdAt: lastActivity,
        });
      }
    });

    // RULE 2: Profile Sent + no update for 1 day → Waiting response
    const sharedPending = shares.filter((s) => s.status === "shared");
    sharedPending.forEach((share) => {
      const daysSince = differenceInDays(now, new Date(share.created_at));
      if (daysSince >= 1) {
        const cl = clientMap[share.client_id];
        const md = maidMap[share.maid_id];
        items.push({
          id: `pending-${share.id}`,
          type: "profile_sent",
          title: `Waiting response`,
          subtitle: `Profile of ${md?.name || "Maid"} sent ${daysSince}d ago — no update`,
          priority: daysSince >= 3 ? "urgent" : "normal",
          link: `/client/${share.client_id}`,
          clientName: cl?.client_name || "Client",
          clientPhone: cl?.phone,
          createdAt: share.created_at,
        });
      }
    });

    // RULE 3: Trial stage → task after 2 days
    const trialReqs = requirements.filter((r) => (r.pipeline_stage || "").toLowerCase() === "trial");
    trialReqs.forEach((req) => {
      const daysSince = differenceInDays(now, new Date(req.updated_at || req.created_at));
      if (daysSince >= 2) {
        const cl = clientMap[req.client_id];
        items.push({
          id: `trial-${req.id}`,
          type: "trial",
          title: `Trial follow-up`,
          subtitle: `Trial ongoing for ${daysSince} days — check status`,
          priority: "urgent",
          link: `/client/${req.client_id}`,
          clientName: cl?.client_name || "Client",
          clientPhone: cl?.phone,
          createdAt: req.updated_at,
        });
      }
    });

    // RULE 4: Replacement open > 1 day → Urgent replacement follow-up
    replacements.forEach((rr) => {
      const daysSince = differenceInDays(now, new Date(rr.created_at));
      if (daysSince >= 1) {
        const cl = clientMap[rr.client_id];
        items.push({
          id: `replacement-${rr.id}`,
          type: "replacement",
          title: `Replacement pending`,
          subtitle: `Open for ${daysSince} days — ${rr.status}`,
          priority: "urgent",
          link: `/client/${rr.client_id}`,
          clientName: cl?.client_name || "Client",
          clientPhone: cl?.phone,
          createdAt: rr.created_at,
        });
      }
    });

    // Renewal reminders: contracts expiring within 7 days
    contracts.forEach((contract) => {
      if (contract.status !== "active" || !contract.end_date) return;
      const daysUntil = differenceInDays(new Date(contract.end_date), now);
      if (daysUntil <= 7 && daysUntil >= -3) {
        const cl = clientMap[contract.client_id];
        const md = maidMap[contract.maid_id];
        items.push({
          id: `renewal-${contract.id}`,
          type: "renewal",
          title: `Renewal pending`,
          subtitle: daysUntil <= 0
            ? `Expired ${Math.abs(daysUntil)} days ago`
            : `Expires in ${daysUntil} days (${format(new Date(contract.end_date), "dd MMM")})`,
          priority: daysUntil <= 3 ? "urgent" : "normal",
          link: `/client/${contract.client_id}`,
          clientName: cl?.client_name || "Client",
          clientPhone: cl?.phone,
          meta: md?.name,
          createdAt: contract.created_at,
        });
      }
    });

    // Payment reminders: unpaid or partial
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
          title: `Payment pending`,
          subtitle: `₹${remaining.toLocaleString()} remaining of ₹${totalFee.toLocaleString()}`,
          priority: paid === 0 ? "urgent" : "normal",
          link: `/client/${contract.client_id}`,
          clientName: cl?.client_name || "Client",
          clientPhone: cl?.phone,
          meta: paid === 0 ? "Unpaid" : "Partial",
          createdAt: contract.created_at,
        });
      }
    });

    // Sort: urgent first, then normal, then low
    const priorityOrder = { urgent: 0, normal: 1, low: 2 };
    items.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);
    return items;
  }, [clients, contracts, shares, requirements, replacements, clientMap, maidMap, paidPerContract]);

  return { loading, tasks };
}
