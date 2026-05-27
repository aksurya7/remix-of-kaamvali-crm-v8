import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const authHeader = req.headers.get("Authorization") ?? "";
  if (authHeader !== `Bearer ${SERVICE_KEY}`) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    SERVICE_KEY,
  );


  const startedAt = new Date().toISOString();
  console.log(`[send-reminders] tick @ ${startedAt}`);

  let processed = 0;
  let escalated = 0;
  let overdueMarked = 0;
  const errors: Array<{ task_id: string; error: string }> = [];

  try {
    const nowIso = new Date().toISOString();
    const today = nowIso.slice(0, 10);

    // ===== A) Process due, un-sent reminders =====
    const { data: dueTasks, error: fetchErr } = await supabase
      .from("manual_tasks")
      .select("id, client_id, title, task_type, priority, due_date, reminder_at")
      .eq("status", "open")
      .eq("reminder_sent", false)
      .not("reminder_at", "is", null)
      .lte("reminder_at", nowIso)
      .limit(200);

    if (fetchErr) throw fetchErr;

    for (const task of dueTasks ?? []) {
      const { data: claimed, error: claimErr } = await supabase
        .from("manual_tasks")
        .update({
          reminder_sent: true,
          reminder_triggered_at: nowIso,
        })
        .eq("id", task.id)
        .eq("reminder_sent", false)
        .select("id")
        .maybeSingle();

      if (claimErr) { errors.push({ task_id: task.id, error: claimErr.message }); continue; }
      if (!claimed) continue;

      const { error: logErr } = await supabase.from("reminder_logs").insert({
        task_id: task.id,
        client_id: task.client_id,
        channel: "internal",
        status: "notified",
        payload: {
          title: task.title,
          task_type: task.task_type,
          priority: task.priority,
          due_date: task.due_date,
          reminder_at: task.reminder_at,
        },
      });
      if (logErr) { errors.push({ task_id: task.id, error: logErr.message }); continue; }
      processed++;
    }

    // ===== B) Mark overdue: due_date < today AND still open =====
    const { data: overdueRows, error: overdueErr } = await supabase
      .from("manual_tasks")
      .update({ is_overdue: true, priority: "urgent" })
      .eq("status", "open")
      .eq("is_overdue", false)
      .lt("due_date", today)
      .not("due_date", "is", null)
      .select("id");
    if (overdueErr) errors.push({ task_id: "overdue-batch", error: overdueErr.message });
    overdueMarked = overdueRows?.length ?? 0;

    // ===== C) Escalation: reminder fired >= 2 hours ago, task still open =====
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    const { data: escalateCandidates, error: escErr } = await supabase
      .from("manual_tasks")
      .select("id, client_id, title, reminder_triggered_at")
      .eq("status", "open")
      .eq("reminder_sent", true)
      .not("reminder_triggered_at", "is", null)
      .lte("reminder_triggered_at", twoHoursAgo)
      .limit(200);
    if (escErr) errors.push({ task_id: "escalation-fetch", error: escErr.message });

    for (const t of escalateCandidates ?? []) {
      // Skip if we've already escalated in the last 2 hours
      const { data: lastEsc } = await supabase
        .from("reminder_logs")
        .select("id, triggered_at")
        .eq("task_id", t.id)
        .eq("status", "escalated")
        .order("triggered_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (lastEsc && new Date(lastEsc.triggered_at).getTime() > Date.now() - 2 * 60 * 60 * 1000) continue;

      await supabase.from("manual_tasks").update({ priority: "urgent" }).eq("id", t.id);
      await supabase.from("reminder_logs").insert({
        task_id: t.id,
        client_id: t.client_id,
        channel: "internal",
        status: "escalated",
        payload: { title: t.title, reason: "Ignored for 2+ hours" },
      });
      escalated++;
    }

    return new Response(
      JSON.stringify({ ok: true, processed, escalated, overdueMarked, errors, startedAt }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[send-reminders] failed", msg);
    return new Response(
      JSON.stringify({ ok: false, error: msg, processed, escalated, overdueMarked }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
