// PHASE SHARE.1 — Public share resolver (token-gated, server-projected)
// No JWT required. This is the ONLY way anonymous users access maid data.
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

// Fields we will NEVER serialize, even if accidentally added to allowlist.
const HARD_BLOCKLIST = new Set([
  "phone", "alt_phone", "aadhaar_number", "partner_phone", "partner_aadhaar_number",
  "current_address", "native_place",
  "address_flat", "address_building", "address_landmark", "address_pincode",
  "address_area", "address_state",
  "caller_notes", "acquisition_cost",
  "lead_source", "lead_source_detail", "referred_by_name", "referred_by_phone",
  "referral_source_type", "referral_entity_id", "agency_name",
  "is_blacklisted", "blacklist_reason", "blacklist_notes", "blacklisted_at", "blacklisted_by",
  "status", "deleted_at", "updated_at",
  "email", "divorce_notes",
]);

function project(maid: Record<string, any>, allowlist: string[]) {
  const out: Record<string, any> = {};
  for (const key of allowlist) {
    if (HARD_BLOCKLIST.has(key)) continue;
    if (maid[key] !== undefined && maid[key] !== null) out[key] = maid[key];
  }
  // Always coarsen address: city only, never full street
  if (allowlist.includes("work_area")) out.work_area = maid.work_area ?? null;
  if (allowlist.includes("address_city")) out.address_city = maid.address_city ?? null;
  return out;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const url = new URL(req.url);
    let handle = url.searchParams.get("handle") ?? "";
    if (!handle && req.method === "POST") {
      const body = await req.json().catch(() => ({}));
      handle = body.handle ?? "";
    }
    if (!handle || handle.length < 8) return json({ status: "not_found" }, 404);

    // Extract token = last "-"-separated segment
    const token = handle.includes("-") ? handle.split("-").pop()! : handle;
    if (!token || token.length < 16) return json({ status: "not_found" }, 404);

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    if (!SERVICE_KEY) {
      console.error("public-share: SUPABASE_SERVICE_ROLE_KEY missing");
      return json({ status: "error", message: "Service key missing" }, 500);
    }
    const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { headers: { Authorization: `Bearer ${SERVICE_KEY}` } },
    });

    const { data: share, error } = await admin
      .from("maid_profile_shares")
      .select("*")
      .eq("token", token)
      .maybeSingle();
    if (error) {
      console.error("public-share: shares query failed", error);
      return json({ status: "error", message: error.message }, 500);
    }


    if (!share) return json({ status: "not_found" }, 404);

    const { data: settings } = await admin
      .from("company_settings")
      .select("company_name, logo_url, primary_color, company_phone, sharing_enabled")
      .limit(1)
      .maybeSingle();

    const branding = {
      company_name: settings?.company_name ?? "Kaamvali",
      logo_url: settings?.logo_url ?? null,
      primary_color: settings?.primary_color ?? "#f97316",
    };

    // Global kill switch
    if (settings && settings.sharing_enabled === false) {
      return json({ status: "disabled", branding });
    }

    // Compute live status
    const now = Date.now();
    let status: string = share.status;
    if (share.revoked_at) status = "revoked";
    else if (new Date(share.expires_at).getTime() < now) status = "expired";

    const cta = {
      whatsapp_enabled: share.cta_snapshot?.whatsapp_enabled ?? true,
      call_enabled: share.cta_snapshot?.call_enabled ?? true,
      contact_phone: share.cta_snapshot?.contact_phone ?? settings?.company_phone ?? "",
      whatsapp_template:
        share.whatsapp_template_snapshot ??
        `Hi, I am interested in this profile (Ref: ${token.slice(0, 6)})`,
    };

    if (status !== "active") {
      return json({ status, branding, cta });
    }

    // Fetch & project maid
    const { data: maid } = await admin.from("maids").select("*").eq("id", share.maid_id).maybeSingle();
    if (!maid) return json({ status: "not_found", branding, cta }, 404);

    const allowlist: string[] = Array.isArray(share.visibility_snapshot) ? share.visibility_snapshot : [];
    const projected = project(maid, allowlist);

    // Best-effort view tracking (don't fail the response if logging fails)
    try { await admin.rpc("increment_share_view", { _share_id: share.id }); } catch (_) {}
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
    const ipHash = ip ? await hash(ip + token) : null;
    try {
      await admin.from("public_share_views").insert({
        share_id: share.id,
        ip_hash: ipHash,
        user_agent: req.headers.get("user-agent")?.slice(0, 256) ?? null,
        referrer: req.headers.get("referer")?.slice(0, 256) ?? null,
      });
    } catch (_) {}


    return json({
      status: "active",
      branding,
      cta,
      pdf_enabled: !!share.pdf_enabled,
      tracking: share.tracking_snapshot ?? {},
      maid: projected,
      maid_ref: token.slice(0, 6).toUpperCase(),
      expires_at: share.expires_at,
    });
  } catch (e) {
    console.error("public-share error", e);
    return json({ status: "error", message: "Internal error" }, 500);
  }
});

async function hash(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}
