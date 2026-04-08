import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, User, Calendar } from "lucide-react";

interface ShareRecord {
  id: string;
  maid_id: string;
  client_id: string;
  shared_by: string;
  status: string;
  notes: string | null;
  created_at: string;
  maid?: { name: string; maid_id: string | null; work_area: string };
  client?: { client_name: string; phone: string; location: string };
}

interface Props {
  entityType: "client" | "maid";
  entityId: string;
}

const STATUS_COLORS: Record<string, string> = {
  shared: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  shortlisted: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
  hired: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  rejected: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
};

export default function SharePipelineView({ entityType, entityId }: Props) {
  const [shares, setShares] = useState<ShareRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchShares = async () => {
    const { data } = await supabase
      .from("profile_shares")
      .select("*")
      .eq(entityType === "client" ? "client_id" : "maid_id", entityId)
      .order("created_at", { ascending: false });

    if (data && data.length > 0) {
      const ids = data.map((s: any) => entityType === "client" ? s.maid_id : s.client_id);
      if (entityType === "client") {
        const { data: maids } = await supabase.from("maids").select("id, name, maid_id, work_area").in("id", ids);
        const maidMap = Object.fromEntries((maids || []).map((m) => [m.id, m]));
        setShares(data.map((s: any) => ({ ...s, maid: maidMap[s.maid_id] })));
      } else {
        const { data: clients } = await supabase.from("clients").select("id, client_name, phone, location").in("id", ids);
        const clientMap = Object.fromEntries((clients || []).map((c) => [c.id, c]));
        setShares(data.map((s: any) => ({ ...s, client: clientMap[s.client_id] })));
      }
    } else {
      setShares([]);
    }
    setLoading(false);
  };

  useEffect(() => { fetchShares(); }, [entityId]);

  const updateStatus = async (id: string, status: string) => {
    const { error } = await supabase.from("profile_shares").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) { toast({ title: "Error", variant: "destructive" }); return; }
    toast({ title: `Status changed to ${status}` });
    fetchShares();
  };

  if (loading) return <div className="flex justify-center py-4"><Loader2 className="h-4 w-4 animate-spin text-primary" /></div>;

  const title = entityType === "client" ? "📋 Shared Profiles" : "📤 Shared With Clients";

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-primary">{title}</h3>

      {shares.length === 0 && (
        <p className="text-xs text-muted-foreground text-center py-3">No profiles shared yet.</p>
      )}

      {shares.map((share) => {
        const displayName = entityType === "client" ? share.maid?.name : share.client?.client_name;
        const displayId = entityType === "client" ? share.maid?.maid_id : null;
        const displayLocation = entityType === "client" ? share.maid?.work_area : share.client?.location;

        return (
          <Card key={share.id}>
            <CardContent className="p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <User className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-sm font-medium">{displayName || "Unknown"}</span>
                    {displayId && <Badge variant="outline" className="text-[9px] font-mono">{displayId}</Badge>}
                    <Badge className={`text-[9px] ${STATUS_COLORS[share.status] || ""}`}>{share.status}</Badge>
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                    {displayLocation && <span>{displayLocation}</span>}
                    <span className="flex items-center gap-1"><Calendar className="h-3 w-3" /> {new Date(share.created_at).toLocaleDateString()}</span>
                  </div>
                </div>
                <Select value={share.status} onValueChange={(v) => updateStatus(share.id, v)}>
                  <SelectTrigger className="h-7 w-[110px] text-[10px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="shared">📤 Shared</SelectItem>
                    <SelectItem value="shortlisted">⭐ Shortlisted</SelectItem>
                    <SelectItem value="hired">✅ Hired</SelectItem>
                    <SelectItem value="rejected">❌ Rejected</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
