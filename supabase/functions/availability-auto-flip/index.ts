// PHASE 1 — Availability auto-flip + caller confirmation task
// Runs daily via pg_cron. For every maid whose available_from <= today and
// state is one of (future, on_job, gaav, notice_period), flip to
// available_now and create a mandatory manual_task for the right caller.
//
// Caller assignment cascade:
//   1) availability_updated_by (if matches a profile)
//   2) most recent change_logs row for this maid with a known user
//   3) maid creator (not tracked yet → skipped)
//   4) unassigned queue (assigned_to_user_id = null) — any caller picks up.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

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


  const today = new Date().toISOString().slice(0, 10);
  const eligibleStates = ["future", "on_job", "gaav", "notice_period"];

  const { data: dueMaids, error: dueErr } = await supabase
    .from("maids")
    .select("id, name, availability_state, available_from, availability_updated_by")
    .in("availability_state", eligibleStates)
    .lte("available_from", today)
    .is("deleted_at", null);

  if (dueErr) {
    return new Response(JSON.stringify({ ok: false, error: dueErr.message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const results: any[] = [];

  for (const m of dueMaids || []) {
    // 1) Flip state → available_now. Trigger writes maid_availability_history.
    //    We tag source via a follow-up history row since the trigger defaults to 'manual'.
    const { error: updErr } = await supabase
      .from("maids")
      .update({
        availability_state: "available_now",
        availability_updated_by: "Auto-flip cron",
        // available_from cleared once she's actually available
        // (kept for analytics via history snapshot)
      })
      .eq("id", m.id);

    if (updErr) {
      results.push({ maid_id: m.id, ok: false, error: updErr.message });
      continue;
    }

    // Overwrite source on the just-inserted history row
    await supabase
      .from("maid_availability_history")
      .update({ source: "auto_flip" })
      .eq("maid_id", m.id)
      .eq("to_state", "available_now")
      .order("changed_at", { ascending: false })
      .limit(1);

    // 2) Resolve caller via cascade
    let assignedTo: string | null = null;

    if (m.availability_updated_by && m.availability_updated_by !== "Auto-flip cron") {
      const { data: p1 } = await supabase
        .from("profiles").select("id").eq("full_name", m.availability_updated_by).limit(1);
      if (p1 && p1[0]) assignedTo = p1[0].id;
    }

    if (!assignedTo) {
      const { data: lastChange } = await supabase
        .from("change_logs")
        .select("changed_by")
        .eq("entity_id", m.id).eq("entity_type", "maid")
        .neq("changed_by", "System").neq("changed_by", "Auto-flip cron")
        .order("created_at", { ascending: false }).limit(1);
      if (lastChange && lastChange[0]?.changed_by) {
        const { data: p2 } = await supabase
          .from("profiles").select("id").eq("full_name", lastChange[0].changed_by).limit(1);
        if (p2 && p2[0]) assignedTo = p2[0].id;
      }
    }

    // 3) Create mandatory confirmation task
    const { error: taskErr } = await supabase.from("manual_tasks").insert({
      title: `Confirm ${m.name} is actually available today`,
      notes: `Auto-flipped from "${m.availability_state}" → available_now. Call to confirm she can start now; if not, update her availability state with a new reason.`,
      entity_type: "maid",
      entity_id: m.id,
      due_date: today,
      task_type: "follow_up",
      reminder_category: "follow_up",
      priority: "high",
      status: "open",
      assigned_to_user_id: assignedTo,
    });

    // 4) Activity log
    await supabase.from("activity_logs").insert({
      action_type: "maid_edited",
      description: `Auto-flipped ${m.name} from ${m.availability_state} → available_now (was due ${m.available_from})`,
      related_entity_type: "maid",
      related_entity_id: m.id,
      user_name: "Auto-flip cron",
    });

    results.push({ maid_id: m.id, name: m.name, ok: !taskErr, assigned_to: assignedTo });
  }

  return new Response(
    JSON.stringify({ ok: true, flipped: results.length, results }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } },
  );
});
