import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { logActivity } from "@/lib/activityLogger";
import { Search, User, Copy, Loader2, Link2 } from "lucide-react";
import { generateShareToken, slugify, buildShareHandle, publicShareUrl } from "@/lib/shareToken";

interface Props {
  open: boolean;
  onClose: () => void;
  maidId: string;
  maidName: string;
  // legacy prop, ignored — URL is now derived from token
  shareUrl?: string;
}

export default function ShareWithClientDialog({ open, onClose, maidId, maidName }: Props) {
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<any>(null);
  const [maidServices, setMaidServices] = useState<string[]>([]);
  const [maidArea, setMaidArea] = useState<string>("");
  const { toast } = useToast();

  useEffect(() => {
    if (!open) return;
    (async () => {
      const [{ data: s }, { data: m }] = await Promise.all([
        supabase.from("company_settings").select("*").limit(1).maybeSingle(),
        supabase.from("maids").select("services,work_area,address_city").eq("id", maidId).maybeSingle(),
      ]);
      setSettings(s);
      setMaidServices((m?.services as string[]) || []);
      setMaidArea(m?.address_city || m?.work_area || "");
    })();
  }, [open, maidId]);

  const doSearch = async (q: string) => {
    setSearch(q);
    if (q.length < 2) { setResults([]); return; }
    setSearching(true);
    const { data } = await supabase.from("clients")
      .select("id, client_name, phone, location")
      .is("deleted_at", null)
      .or(`client_name.ilike.%${q}%,phone.ilike.%${q}%`)
      .limit(10);
    setResults(data || []);
    setSearching(false);
  };

  const buildSnapshot = (s: any) => {
    const allowlist: string[] = Array.isArray(s?.public_visibility_allowlist)
      ? s.public_visibility_allowlist
      : ["name","photo_url","age","gender","languages","services","skills","work_type","work_hours","experience_years","salary_min","salary_max","work_area"];
    return {
      visibility: allowlist,
      cta: {
        whatsapp_enabled: !!s?.cta_whatsapp_enabled,
        call_enabled: !!s?.cta_call_enabled,
        contact_phone: s?.company_phone || "",
      },
      tracking: {
        pixel_meta_id: s?.pixel_meta_id || null,
        gtm_id: s?.gtm_id || null,
      },
      whatsapp_template: s?.whatsapp_template || null,
      contact_routing: { mode: s?.contact_routing || "agency" },
      expiry_days: s?.public_share_default_days || 7,
    };
  };

  const createShare = async (clientId: string | null, clientName?: string) => {
    setSaving(true);
    try {
      const snap = buildSnapshot(settings);
      const token = generateShareToken(22);
      const firstService = maidServices[0] || "";
      const slug = slugify(`${maidName} ${firstService} ${maidArea}`);
      const handle = buildShareHandle(slug, token);
      const expiresAt = new Date(Date.now() + snap.expiry_days * 86400000).toISOString();

      const { data: userRes } = await supabase.auth.getUser();
      const sharedByUserId = userRes?.user?.id ?? null;

      const { data: inserted, error } = await supabase.from("maid_profile_shares").insert({
        token,
        slug,
        maid_id: maidId,
        client_id: clientId,
        shared_by_user_id: sharedByUserId,
        shared_by_name: userRes?.user?.email?.split("@")[0] || "Admin",
        expires_at: expiresAt,
        visibility_snapshot: snap.visibility,
        cta_snapshot: snap.cta,
        tracking_snapshot: snap.tracking,
        whatsapp_template_snapshot: snap.whatsapp_template,
        contact_routing_snapshot: snap.contact_routing,
      }).select("id").single();

      if (error) throw error;

      // Atomic share-counter increment
      try { await (supabase.rpc as any)("increment_maid_shared", { _maid_id: maidId }); } catch {}

      // 24h follow-up reminder
      const due = new Date(Date.now() + 86400000);
      await supabase.from("manual_tasks").insert({
        entity_type: "maid",
        entity_id: maidId,
        client_id: clientId,
        task_type: "share_followup",
        reminder_category: "follow_up",
        title: clientName
          ? `Confirm share of ${maidName} → ${clientName}`
          : `Confirm share of ${maidName}`,
        notes: `Share link: ${publicShareUrl(handle)}\nExpires: ${expiresAt}`,
        priority: "normal",
        due_date: due.toISOString().slice(0, 10),
        reminder_at: due.toISOString(),
        assigned_to_user_id: sharedByUserId,
        status: "open",
      }).then(() => {}, () => {});

      const url = publicShareUrl(handle);
      await navigator.clipboard.writeText(url).catch(() => {});

      logActivity("profile_shared",
        clientName ? `Shared ${maidName} with ${clientName}` : `Generated share link for ${maidName}`,
        "maid", maidId,
        { share_id: inserted?.id, client_id: clientId, client_name: clientName, url, expires_at: expiresAt },
      );
      if (clientId) {
        logActivity("profile_received", `Received ${maidName}'s profile`, "client", clientId,
          { share_id: inserted?.id, maid_id: maidId, maid_name: maidName });
      }

      toast({
        title: clientName ? `Shared with ${clientName} 🔗` : "Share link copied 🔗",
        description: `Link expires in ${snap.expiry_days} days. Follow-up task created.`,
      });
      onClose();
    } catch (e: any) {
      toast({ title: "Error", description: e?.message ?? String(e), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Share {maidName}'s Profile</DialogTitle>
          <DialogDescription>
            Generates a secure, time-limited link (default {settings?.public_share_default_days ?? 7} days).
            Sensitive fields are never exposed. A 24-hour follow-up reminder will be created.
          </DialogDescription>
        </DialogHeader>

        <Button onClick={() => createShare(null)} disabled={saving} variant="secondary" className="gap-2">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
          Generate link only (no client)
        </Button>

        <div className="text-xs text-muted-foreground text-center">— or assign to a client —</div>

        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Search client by name or phone..."
            value={search}
            onChange={(e) => doSearch(e.target.value)}
          />
        </div>

        {searching && <div className="flex justify-center py-4"><Loader2 className="h-4 w-4 animate-spin" /></div>}

        <div className="max-h-60 overflow-y-auto space-y-1">
          {results.map((client) => (
            <button
              key={client.id}
              disabled={saving}
              onClick={() => createShare(client.id, client.client_name)}
              className="w-full text-left px-3 py-2.5 rounded-md hover:bg-muted flex items-center gap-3 transition-colors"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <User className="h-4 w-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{client.client_name}</p>
                <p className="text-xs text-muted-foreground">{client.phone} {client.location && `• ${client.location}`}</p>
              </div>
              <Copy className="h-3.5 w-3.5 text-muted-foreground" />
            </button>
          ))}
          {search.length >= 2 && results.length === 0 && !searching && (
            <p className="text-xs text-muted-foreground text-center py-4">No clients found</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
