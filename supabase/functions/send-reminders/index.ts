import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const startedAt = new Date().toISOString();
  console.log(`[send-reminders] tick @ ${startedAt}`);

  try {
    // 1) Find due, un-sent reminders for open tasks
    const { data: dueTasks, error: fetchErr } = await supabase
      .from("manual_tasks")
      .select("id, client_id, title, task_type, priority, due_date, reminder_at")
      .eq("status", "open")
      .eq("reminder_sent", false)
      .not("reminder_at", "is", null)
      .lte("reminder_at", new Date().toISOString())
      .limit(200);

    if (fetchErr) throw fetchErr;

    if (!dueTasks || dueTasks.length === 0) {
      return new Response(
        JSON.stringify({ ok: true, processed: 0, startedAt }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    console.log(`[send-reminders] found ${dueTasks.length} due reminders`);

    let processed = 0;
    const errors: Array<{ task_id: string; error: string }> = [];

    for (const task of dueTasks) {
      // 2) Idempotent claim: only update rows that are still un-sent.
      //    If two workers race, only one will get a row back.
      const { data: claimed, error: claimErr } = await supabase
        .from("manual_tasks")
        .update({
          reminder_sent: true,
          reminder_triggered_at: new Date().toISOString(),
        })
        .eq("id", task.id)
        .eq("reminder_sent", false)
        .select("id")
        .maybeSingle();

      if (claimErr) {
        errors.push({ task_id: task.id, error: claimErr.message });
        continue;
      }
      if (!claimed) continue; // already claimed by another worker

      // 3) Log the dispatch (channel = internal for now; future: whatsapp/push)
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

      if (logErr) {
        errors.push({ task_id: task.id, error: logErr.message });
        continue;
      }

      // 4) FUTURE HOOKS — keep structure ready:
      //    await sendWhatsApp(task);
      //    await sendPushNotification(task);

      processed++;
    }

    return new Response(
      JSON.stringify({ ok: true, processed, errors, startedAt }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[send-reminders] failed", msg);
    return new Response(
      JSON.stringify({ ok: false, error: msg }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
