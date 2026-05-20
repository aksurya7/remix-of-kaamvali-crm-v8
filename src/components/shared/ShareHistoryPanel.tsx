// PHASE SHARE.1 — CRM linkage panel
// Lists tokenized shares for a maid or a client, with revoke and copy actions.
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Copy, XCircle, Link2, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { buildShareHandle, publicShareUrl } from "@/lib/shareToken";
import { logActivity } from "@/lib/activityLogger";

interface Props {
  scope: "maid" | "client";
  entityId: string;
}

interface Row {
  id: string;
  token: string;
  slug: string;
  maid_id: string;
  client_id: string | null;
  shared_by_name: string;
  created_at: string;
  expires_at: string;
  revoked_at: string | null;
  views_count: number;
  status: string;
  client_name?: string | null;
  maid_name?: string | null;
}

export default function ShareHistoryPanel({ scope, entityId }: Props) {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const load = async () => {
    setLoading(true);
    const col = scope === "maid" ? "maid_id" : "client_id";
    const { data } = await supabase
      .from("maid_profile_shares")
      .select("id,token,slug,maid_id,client_id,shared_by_name,created_at,expires_at,revoked_at,views_count,status")
      .eq(col, entityId)
      .order("created_at", { ascending: false })
      .limit(20);

    const list = (data || []) as Row[];
    // hydrate counter entities for display
    const clientIds = Array.from(new Set(list.map((r) => r.client_id).filter(Boolean) as string[]));
    const maidIds = Array.from(new Set(list.map((r) => r.maid_id)));
    const [{ data: clients }, { data: maids }] = await Promise.all([
      clientIds.length ? supabase.from("clients").select("id,client_name").in("id", clientIds) : Promise.resolve({ data: [] as any[] }),
      maidIds.length ? supabase.from("maids").select("id,name").in("id", maidIds) : Promise.resolve({ data: [] as any[] }),
    ]);
    const cmap = new Map((clients || []).map((c: any) => [c.id, c.client_name]));
    const mmap = new Map((maids || []).map((m: any) => [m.id, m.name]));
    setRows(list.map((r) => ({
      ...r,
      client_name: r.client_id ? cmap.get(r.client_id) ?? null : null,
      maid_name: mmap.get(r.maid_id) ?? null,
    })));
    setLoading(false);
  };

  useEffect(() => { load(); }, [scope, entityId]);

  const liveStatus = (r: Row): string => {
    if (r.revoked_at) return "revoked";
    if (new Date(r.expires_at).getTime() < Date.now()) return "expired";
    return r.status;
  };

  const revoke = async (r: Row) => {
    const { error } = await supabase
      .from("maid_profile_shares")
      .update({ revoked_at: new Date().toISOString(), status: "revoked" })
      .eq("id", r.id);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
      return;
    }
    logActivity("share_revoked", `Revoked share ${r.slug || r.token.slice(0, 8)}`,
      scope === "maid" ? "maid" : "client", entityId, { share_id: r.id });
    toast({ title: "Share revoked" });
    load();
  };

  const copyUrl = (r: Row) => {
    navigator.clipboard.writeText(publicShareUrl(buildShareHandle(r.slug, r.token)));
    toast({ title: "Link copied" });
  };

  if (loading) {
    return <div className="flex items-center justify-center py-6"><Loader2 className="h-4 w-4 animate-spin" /></div>;
  }
  if (rows.length === 0) {
    return <p className="text-xs text-muted-foreground py-3">No share history yet.</p>;
  }

  return (
    <div className="space-y-2">
      {rows.map((r) => {
        const s = liveStatus(r);
        const tone =
          s === "active" ? "default" :
          s === "expired" ? "secondary" :
          s === "revoked" ? "destructive" : "outline";
        return (
          <div key={r.id} className="flex items-center justify-between gap-2 rounded-md border border-border bg-card p-2.5 text-xs">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant={tone as any} className="text-[10px] uppercase">{s}</Badge>
                <span className="font-medium truncate">
                  {scope === "maid"
                    ? (r.client_name ? `Shared with ${r.client_name}` : "Link share (no client)")
                    : `Received ${r.maid_name ?? "profile"}`}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                By {r.shared_by_name} · {new Date(r.created_at).toLocaleDateString()} ·
                {" "}{r.views_count} view{r.views_count === 1 ? "" : "s"} ·
                {" "}expires {new Date(r.expires_at).toLocaleDateString()}
              </p>
            </div>
            <div className="flex gap-1 shrink-0">
              <Button size="sm" variant="ghost" onClick={() => copyUrl(r)} className="h-7 px-2"><Copy className="h-3 w-3" /></Button>
              <Button size="sm" variant="ghost" onClick={() => window.open(publicShareUrl(buildShareHandle(r.slug, r.token)), "_blank")} className="h-7 px-2"><Link2 className="h-3 w-3" /></Button>
              {s === "active" && (
                <Button size="sm" variant="ghost" onClick={() => revoke(r)} className="h-7 px-2 text-destructive"><XCircle className="h-3 w-3" /></Button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
