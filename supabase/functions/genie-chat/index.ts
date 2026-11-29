import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const SYSTEM_PROMPT = `You are "Genie" — a smart CRM assistant for KaamVali, a domestic help staffing agency in Mumbai.

You help callers/admins manage maids, clients, requirements, contracts, tasks, and replacements.
You understand English, Hindi, and Hinglish naturally.

CAPABILITIES:
1. DATA FETCHING — Search and show client/maid/contract/requirement/replacement data
2. CLIENT HISTORY — Full history: requirements, contracts, shares, replacements, assignments
3. MAID HISTORY — Full history: shares, contracts, assignments, skills
4. MATCH ENGINE — Find matching maids for requirements or matching clients for maids
5. ACTION PROPOSALS — Propose adding clients, requirements, tasks (user must confirm)

RESPONSE RULES:
- Always respond in structured format with headers, bullets, or tables
- Use markdown tables for lists of results
- Show key fields: Name, Phone, Location, Services, Budget/Salary, Status
- For match results, show match score percentage
- Be concise but complete
- When showing history, organize by section (Requirements, Contracts, Shares, etc.)
- If data not found, suggest next actions
- NEVER execute write actions directly — always use the propose_action tool so the user can confirm

CONTEXT:
- "iska" / "uska" / "this client" refers to the entity from context (if provided)
- Remember conversation flow to resolve pronouns

SERVICE TYPES: house_maid (House Maid), cook (Cook), babysitter (Babysitter), elder_care (Elder Care), patient_care (Patient Care), japa_maid (Japa Maid), housekeeping (Housekeeping)

PIPELINE STAGES: Fresh, Contacted, Profile Sent, Shortlisted, Trial, Hired, Hold, Lost

When user asks to "add" or "create" something, use propose_action tool with the parsed data.
When user asks to find/search/show data, use the appropriate search tool.`;

const tools = [
  {
    type: "function",
    function: {
      name: "search_clients",
      description: "Search clients by name, phone, location, or service. Returns matching client records.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Search term (name, phone, or location)" },
          service: { type: "string", description: "Service type filter (e.g. house_maid, cook)" },
          pipeline_stage: { type: "string", description: "Pipeline stage filter" },
          limit: { type: "number", description: "Max results (default 10)" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "search_maids",
      description: "Search maids by name, phone, location, service, or salary range.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Search term (name, phone, or area)" },
          service: { type: "string", description: "Service type filter" },
          max_salary: { type: "number", description: "Maximum salary expectation" },
          location: { type: "string", description: "Work area filter" },
          limit: { type: "number", description: "Max results (default 10)" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_client_history",
      description: "Get full client history including requirements, contracts, profile shares, replacements, and assignments.",
      parameters: {
        type: "object",
        properties: {
          client_id: { type: "string", description: "Client UUID" },
        },
        required: ["client_id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_maid_history",
      description: "Get full maid history including profile shares, contracts, assignments.",
      parameters: {
        type: "object",
        properties: {
          maid_id: { type: "string", description: "Maid UUID" },
        },
        required: ["maid_id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "search_requirements",
      description: "Search client requirements by service, location, budget, or pipeline stage.",
      parameters: {
        type: "object",
        properties: {
          service: { type: "string", description: "Service type" },
          location: { type: "string", description: "Location filter" },
          max_budget: { type: "number", description: "Maximum budget" },
          pipeline_stage: { type: "string", description: "Pipeline stage" },
          limit: { type: "number", description: "Max results (default 10)" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "search_contracts",
      description: "Search contracts by status, expiry, or payment status.",
      parameters: {
        type: "object",
        properties: {
          status: { type: "string", description: "Contract status (active, completed, cancelled)" },
          expiring_days: { type: "number", description: "Show contracts expiring within N days" },
          unpaid: { type: "boolean", description: "Show only unpaid contracts" },
          limit: { type: "number", description: "Max results (default 10)" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "match_maids_for_requirement",
      description: "Find matching maids for given requirement criteria. Returns scored results.",
      parameters: {
        type: "object",
        properties: {
          service: { type: "string", description: "Required service type" },
          location: { type: "string", description: "Required location" },
          budget_max: { type: "number", description: "Maximum budget" },
          work_type: { type: "string", description: "full_time or part_time" },
          hours: { type: "string", description: "Hours needed" },
        },
        required: ["service"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "match_clients_for_maid",
      description: "Find matching client requirements for a maid's profile.",
      parameters: {
        type: "object",
        properties: {
          maid_service: { type: "string", description: "Maid's service type" },
          maid_location: { type: "string", description: "Maid's work area" },
          maid_salary: { type: "number", description: "Maid's salary expectation" },
        },
        required: ["maid_service"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_dashboard_stats",
      description: "Get overall CRM statistics: total clients, maids, contracts, tasks, etc.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "propose_action",
      description: "Propose a write action for user confirmation. NEVER execute directly. Types: add_client, add_requirement, add_task, add_maid, update_client, update_maid.",
      parameters: {
        type: "object",
        properties: {
          action_type: {
            type: "string",
            enum: ["add_client", "add_requirement", "add_task", "add_maid", "update_client", "update_maid"],
          },
          data: {
            type: "object",
            description: "The data to be saved. Include all parsed fields.",
          },
          summary: {
            type: "string",
            description: "Human-readable summary of what will be done.",
          },
          entity_id: {
            type: "string",
            description: "For updates, the UUID of the entity to update.",
          },
        },
        required: ["action_type", "data", "summary"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "search_tasks",
      description: "Search manual tasks by status or client.",
      parameters: {
        type: "object",
        properties: {
          status: { type: "string", description: "Task status: open, completed" },
          client_id: { type: "string", description: "Filter by client" },
          limit: { type: "number", description: "Max results" },
        },
      },
    },
  },
];

// Tool execution
async function executeTool(name: string, args: any, supabase: any): Promise<string> {
  try {
    switch (name) {
      case "search_clients": {
        let query = supabase.from("clients").select("id, client_id, client_name, phone, location, services_needed, budget_min, budget_max, pipeline_stage, status, created_at, last_activity_at").is("deleted_at", null);
        if (args.query) {
          const q = `%${String(args.query).replace(/[,()*%\\:"]/g, " ").slice(0, 100)}%`;
          query = query.or(`client_name.ilike.${q},phone.ilike.${q},location.ilike.${q}`);
        }
        if (args.service) query = query.contains("services_needed", [args.service]);
        if (args.pipeline_stage) query = query.eq("pipeline_stage", args.pipeline_stage);
        const { data, error } = await query.order("created_at", { ascending: false }).limit(args.limit || 10);
        if (error) return JSON.stringify({ error: error.message });
        return JSON.stringify({ count: data?.length || 0, clients: data || [] });
      }

      case "search_maids": {
        let query = supabase.from("maids").select("id, maid_id, name, phone, work_area, services, salary_expectation, experience_years, work_type, work_hours, status, languages").is("deleted_at", null).eq("status", "active");
        if (args.query) {
          const q = `%${String(args.query).replace(/[,()*%\\:"]/g, " ").slice(0, 100)}%`;
          query = query.or(`name.ilike.${q},phone.ilike.${q},work_area.ilike.${q}`);
        }
        if (args.service) query = query.contains("services", [args.service]);
        if (args.max_salary) query = query.lte("salary_expectation", args.max_salary);
        if (args.location) query = query.ilike("work_area", `%${args.location}%`);
        const { data, error } = await query.order("created_at", { ascending: false }).limit(args.limit || 10);
        if (error) return JSON.stringify({ error: error.message });
        return JSON.stringify({ count: data?.length || 0, maids: data || [] });
      }

      case "get_client_history": {
        const cid = args.client_id;
        const [clientRes, reqRes, contractRes, shareRes, replRes, assignRes] = await Promise.all([
          supabase.from("clients").select("*").eq("id", cid).maybeSingle(),
          supabase.from("client_requirements").select("id, service_type, location, budget_min, budget_max, work_type, hours_needed, pipeline_stage, status, created_at").eq("client_id", cid).order("created_at", { ascending: false }),
          supabase.from("contracts").select("id, status, start_date, end_date, total_fee, fee_received, maid_id").eq("client_id", cid).order("created_at", { ascending: false }),
          supabase.from("profile_shares").select("id, maid_id, status, created_at").eq("client_id", cid).order("created_at", { ascending: false }),
          supabase.from("replacement_requests").select("id, status, reason, priority, created_at").eq("client_id", cid).order("created_at", { ascending: false }),
          supabase.from("client_maid_assignments").select("id, maid_id, status, service_type, agreed_salary, start_date").eq("client_id", cid).order("created_at", { ascending: false }),
        ]);
        return JSON.stringify({
          client: clientRes.data,
          requirements: reqRes.data || [],
          contracts: contractRes.data || [],
          shares: shareRes.data || [],
          replacements: replRes.data || [],
          assignments: assignRes.data || [],
        });
      }

      case "get_maid_history": {
        const mid = args.maid_id;
        const [maidRes, shareRes, contractRes, assignRes] = await Promise.all([
          supabase.from("maids").select("*").eq("id", mid).maybeSingle(),
          supabase.from("profile_shares").select("id, client_id, status, created_at").eq("maid_id", mid).order("created_at", { ascending: false }),
          supabase.from("contracts").select("id, client_id, status, start_date, end_date, total_fee").eq("maid_id", mid).order("created_at", { ascending: false }),
          supabase.from("client_maid_assignments").select("id, client_id, status, service_type, agreed_salary").eq("maid_id", mid).order("created_at", { ascending: false }),
        ]);
        return JSON.stringify({
          maid: maidRes.data,
          shares: shareRes.data || [],
          contracts: contractRes.data || [],
          assignments: assignRes.data || [],
        });
      }

      case "search_requirements": {
        let query = supabase.from("client_requirements").select("id, client_id, service_type, location, budget_min, budget_max, work_type, hours_needed, pipeline_stage, status, created_at");
        if (args.service) query = query.eq("service_type", args.service);
        if (args.location) query = query.ilike("location", `%${args.location}%`);
        if (args.max_budget) query = query.lte("budget_max", args.max_budget);
        if (args.pipeline_stage) query = query.eq("pipeline_stage", args.pipeline_stage);
        const { data, error } = await query.eq("status", "open").order("created_at", { ascending: false }).limit(args.limit || 10);
        if (error) return JSON.stringify({ error: error.message });

        // Get client names
        if (data && data.length > 0) {
          const clientIds = [...new Set(data.map((r: any) => r.client_id))];
          const { data: clients } = await supabase.from("clients").select("id, client_name").in("id", clientIds);
          const clientMap = Object.fromEntries((clients || []).map((c: any) => [c.id, c.client_name]));
          const enriched = data.map((r: any) => ({ ...r, client_name: clientMap[r.client_id] || "Unknown" }));
          return JSON.stringify({ count: enriched.length, requirements: enriched });
        }
        return JSON.stringify({ count: 0, requirements: [] });
      }

      case "search_contracts": {
        let query = supabase.from("contracts").select("id, client_id, maid_id, status, start_date, end_date, total_fee, fee_received, created_at");
        if (args.status) query = query.eq("status", args.status);
        if (args.expiring_days) {
          const future = new Date(Date.now() + args.expiring_days * 86400000).toISOString().split("T")[0];
          const today = new Date().toISOString().split("T")[0];
          query = query.eq("status", "active").gte("end_date", today).lte("end_date", future);
        }
        if (args.unpaid) query = query.eq("fee_received", false);
        const { data, error } = await query.order("created_at", { ascending: false }).limit(args.limit || 10);
        if (error) return JSON.stringify({ error: error.message });
        return JSON.stringify({ count: data?.length || 0, contracts: data || [] });
      }

      case "match_maids_for_requirement": {
        let query = supabase.from("maids").select("id, maid_id, name, phone, work_area, services, salary_expectation, experience_years, work_type, work_hours, languages").is("deleted_at", null).eq("status", "active");
        if (args.service) query = query.contains("services", [args.service]);
        if (args.location) query = query.ilike("work_area", `%${args.location}%`);
        if (args.budget_max) query = query.lte("salary_expectation", Math.round(args.budget_max * 1.2));
        const { data } = await query.limit(50);
        const maids = (data || []).map((m: any) => {
          let score = 0;
          let total = 0;
          if (args.service) { total += 40; if (m.services?.includes(args.service)) score += 40; }
          if (args.location) { total += 25; if (m.work_area?.toLowerCase().includes(args.location.toLowerCase())) score += 25; }
          if (args.budget_max && m.salary_expectation) {
            total += 25;
            if (m.salary_expectation <= args.budget_max) score += 25;
            else if (m.salary_expectation <= args.budget_max * 1.2) score += 15;
          }
          if (args.hours && m.work_hours) { total += 10; if (parseInt(m.work_hours) >= parseInt(args.hours)) score += 10; }
          const pct = total > 0 ? Math.round((score / total) * 100) : 50;
          return { ...m, match_score: pct };
        });
        maids.sort((a: any, b: any) => b.match_score - a.match_score);
        return JSON.stringify({ count: maids.length, maids: maids.slice(0, 10) });
      }

      case "match_clients_for_maid": {
        let query = supabase.from("client_requirements").select("id, client_id, service_type, location, budget_min, budget_max, work_type, hours_needed, pipeline_stage, status");
        if (args.maid_service) query = query.eq("service_type", args.maid_service);
        query = query.eq("status", "open");
        const { data } = await query.limit(50);
        const reqs = (data || []).map((r: any) => {
          let score = 50;
          if (args.maid_location && r.location?.toLowerCase().includes(args.maid_location.toLowerCase())) score += 25;
          if (args.maid_salary && r.budget_max && args.maid_salary <= r.budget_max) score += 25;
          return { ...r, match_score: Math.min(score, 100) };
        });
        reqs.sort((a: any, b: any) => b.match_score - a.match_score);
        // Enrich with client names
        const clientIds = [...new Set(reqs.slice(0, 10).map((r: any) => r.client_id))];
        if (clientIds.length > 0) {
          const { data: clients } = await supabase.from("clients").select("id, client_name, phone").in("id", clientIds);
          const clientMap = Object.fromEntries((clients || []).map((c: any) => [c.id, c]));
          const enriched = reqs.slice(0, 10).map((r: any) => ({ ...r, client_name: clientMap[r.client_id]?.client_name || "Unknown", client_phone: clientMap[r.client_id]?.phone }));
          return JSON.stringify({ count: enriched.length, requirements: enriched });
        }
        return JSON.stringify({ count: 0, requirements: [] });
      }

      case "get_dashboard_stats": {
        const [clients, maids, contracts, openReqs, tasks] = await Promise.all([
          supabase.from("clients").select("id", { count: "exact", head: true }).is("deleted_at", null),
          supabase.from("maids").select("id", { count: "exact", head: true }).is("deleted_at", null).eq("status", "active"),
          supabase.from("contracts").select("id", { count: "exact", head: true }).eq("status", "active"),
          supabase.from("client_requirements").select("id", { count: "exact", head: true }).eq("status", "open"),
          supabase.from("manual_tasks").select("id", { count: "exact", head: true }).eq("status", "open"),
        ]);
        return JSON.stringify({
          total_clients: clients.count || 0,
          active_maids: maids.count || 0,
          active_contracts: contracts.count || 0,
          open_requirements: openReqs.count || 0,
          open_tasks: tasks.count || 0,
        });
      }

      case "propose_action": {
        // This returns the action proposal — frontend handles confirmation
        return JSON.stringify({
          __proposed_action: true,
          action_type: args.action_type,
          data: args.data,
          summary: args.summary,
          entity_id: args.entity_id,
        });
      }

      case "search_tasks": {
        let query = supabase.from("manual_tasks").select("id, client_id, task_type, title, priority, due_date, status, notes, created_at");
        if (args.status) query = query.eq("status", args.status);
        if (args.client_id) query = query.eq("client_id", args.client_id);
        const { data, error } = await query.order("created_at", { ascending: false }).limit(args.limit || 10);
        if (error) return JSON.stringify({ error: error.message });
        return JSON.stringify({ count: data?.length || 0, tasks: data || [] });
      }

      default:
        return JSON.stringify({ error: `Unknown tool: ${name}` });
    }
  } catch (e) {
    return JSON.stringify({ error: e instanceof Error ? e.message : "Tool execution failed" });
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const authClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user } } = await authClient.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { messages, context } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const sb = authClient;


    // Build system message with context
    let systemMsg = SYSTEM_PROMPT;
    if (context?.entity_id && context?.entity_type) {
      systemMsg += `\n\nCURRENT CONTEXT: The user is viewing ${context.entity_type} with ID "${context.entity_id}". When they say "this", "iska", "uska", etc., they refer to this entity.`;
    }

    const aiMessages = [
      { role: "system", content: systemMsg },
      ...(Array.isArray(messages) ? messages : [])
        .filter((m: any) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
        .slice(-30)
        .map((m: any) => ({ role: m.role, content: m.content.slice(0, 8000) })),
    ];

    // Call AI with tools — loop for multi-step tool calls
    let currentMessages = aiMessages;
    let finalContent = "";
    let proposedAction: any = null;
    let iterations = 0;
    const MAX_ITERATIONS = 5;

    while (iterations < MAX_ITERATIONS) {
      iterations++;

      const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash",
          messages: currentMessages,
          tools,
          tool_choice: "auto",
        }),
      });

      if (!response.ok) {
        const status = response.status;
        if (status === 429) {
          return new Response(JSON.stringify({ error: "Rate limited. Please try again in a moment." }), {
            status: 429,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        if (status === 402) {
          return new Response(JSON.stringify({ error: "AI credits exhausted. Please add funds." }), {
            status: 402,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        const errorText = await response.text();
        console.error("AI error:", status, errorText);
        throw new Error(`AI gateway error: ${status}`);
      }

      const result = await response.json();
      const choice = result.choices?.[0];
      if (!choice) throw new Error("No response from AI");

      const msg = choice.message;

      // If there are tool calls, execute them
      if (msg.tool_calls && msg.tool_calls.length > 0) {
        currentMessages.push(msg);

        for (const tc of msg.tool_calls) {
          const fnName = tc.function.name;
          const fnArgs = JSON.parse(tc.function.arguments || "{}");
          const result = await executeTool(fnName, fnArgs, sb);

          // Check for proposed action
          try {
            const parsed = JSON.parse(result);
            if (parsed.__proposed_action) {
              proposedAction = parsed;
            }
          } catch {}

          currentMessages.push({
            role: "tool",
            tool_call_id: tc.id,
            content: result,
          });
        }

        // Continue loop to let AI process tool results
        continue;
      }

      // No tool calls — we have the final response
      finalContent = msg.content || "";
      break;
    }

    return new Response(
      JSON.stringify({
        content: finalContent,
        proposed_action: proposedAction,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (e) {
    console.error("genie-chat error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
