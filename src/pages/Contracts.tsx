import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Search, FileText, Eye } from "lucide-react";

const STATUS_COLORS: Record<string, string> = {
  active: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  completed: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  cancelled: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
};

export default function Contracts() {
  const [contracts, setContracts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  useEffect(() => {
    const fetch = async () => {
      const { data } = await supabase.from("contracts").select("*").order("created_at", { ascending: false });
      if (!data) { setLoading(false); return; }

      // Fetch client and maid names
      const clientIds = [...new Set(data.map(c => c.client_id))];
      const maidIds = [...new Set(data.map(c => c.maid_id))];

      const [{ data: clients }, { data: maids }] = await Promise.all([
        supabase.from("clients").select("id, client_name, phone, location").in("id", clientIds),
        supabase.from("maids").select("id, name, phone, work_area").in("id", maidIds),
      ]);

      const clientMap = Object.fromEntries((clients || []).map(c => [c.id, c]));
      const maidMap = Object.fromEntries((maids || []).map(m => [m.id, m]));

      setContracts(data.map(c => ({
        ...c,
        client: clientMap[c.client_id],
        maid: maidMap[c.maid_id],
      })));
      setLoading(false);
    };
    fetch();
  }, []);

  const filtered = contracts.filter(c => {
    if (statusFilter !== "all" && c.status !== statusFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      const clientName = c.client?.client_name?.toLowerCase() || "";
      const maidName = c.maid?.name?.toLowerCase() || "";
      return clientName.includes(q) || maidName.includes(q);
    }
    return true;
  });

  const getDaysLeft = (endDate: string | null) => {
    if (!endDate) return null;
    return Math.max(0, Math.ceil((new Date(endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)));
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-4xl">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <h1 className="text-xl font-bold flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" /> Contracts
          </h1>
        </div>

        <div className="flex gap-2 mb-4 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input className="pl-9 h-9 text-sm" placeholder="Search client or maid..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[130px] h-9 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground text-sm">No contracts found.</div>
        ) : (
          <div className="space-y-2">
            {filtered.map(c => {
              const daysLeft = getDaysLeft(c.end_date);
              return (
                <Card key={c.id}>
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-medium">{c.client?.client_name || "—"}</span>
                          <span className="text-xs text-muted-foreground">↔</span>
                          <span className="text-sm font-medium">{c.maid?.name || "—"}</span>
                          <Badge className={`text-[9px] ${STATUS_COLORS[c.status] || ""}`}>{c.status}</Badge>
                        </div>
                        <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground flex-wrap">
                          <span>{c.contract_duration_months}mo</span>
                          {c.start_date && <span>Start: {new Date(c.start_date).toLocaleDateString()}</span>}
                          {c.end_date && <span>End: {new Date(c.end_date).toLocaleDateString()}</span>}
                          {daysLeft !== null && (
                            <span className={`font-semibold ${daysLeft <= 7 ? "text-destructive" : daysLeft <= 30 ? "text-yellow-600" : "text-green-600"}`}>
                              {daysLeft} days left
                            </span>
                          )}
                          {c.fee_type && <span>Fee: {c.fee_type.replace(/_/g, " ")}</span>}
                          {c.total_fee > 0 && <span>₹{c.total_fee.toLocaleString()}</span>}
                        </div>
                      </div>
                      <div className="flex gap-1">
                        <Link to={`/client/${c.client_id}`}>
                          <Button variant="ghost" size="icon" className="h-7 w-7" title="View Client"><Eye className="h-3.5 w-3.5" /></Button>
                        </Link>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
