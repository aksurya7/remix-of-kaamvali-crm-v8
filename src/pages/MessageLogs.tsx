import { useState, useEffect } from "react";
import AppLayout from "@/components/layout/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, MessageCircle, Loader2, ChevronLeft, ChevronRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

const PAGE_SIZE = 20;

export default function MessageLogs() {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterDate, setFilterDate] = useState("");
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);

  useEffect(() => { fetchLogs(); }, [page, filterStatus, filterDate]);

  const fetchLogs = async () => {
    setLoading(true);
    let query = supabase.from("message_logs").select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

    if (filterStatus) query = query.eq("status", filterStatus);
    if (filterDate) query = query.gte("created_at", filterDate).lt("created_at", filterDate + "T23:59:59");

    const { data, count } = await query;
    if (data) setLogs(data);
    setTotal(count || 0);
    setLoading(false);
  };

  const filtered = logs.filter((l) =>
    !search || l.recipient_name.toLowerCase().includes(search.toLowerCase()) ||
    l.recipient_phone.includes(search) || l.sender.toLowerCase().includes(search.toLowerCase())
  );

  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <AppLayout>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
          <MessageCircle className="h-5 w-5" /> Message Logs
        </h2>
        <Badge variant="outline">{total} total messages</Badge>
      </div>

      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search by name, phone, sender..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
        </div>
        <Select value={filterStatus} onValueChange={(v) => { setFilterStatus(v); setPage(0); }}>
          <SelectTrigger className="w-32"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="sent">Sent</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="failed">Failed</SelectItem>
          </SelectContent>
        </Select>
        <Input type="date" value={filterDate} onChange={(e) => { setFilterDate(e.target.value); setPage(0); }} className="w-40" />
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
      ) : filtered.length === 0 ? (
        <Card><CardContent className="p-8 text-center text-muted-foreground">No message logs found.</CardContent></Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((log) => (
            <Card key={log.id}>
              <CardContent className="p-3 flex items-start gap-3">
                <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  log.status === "sent" ? "bg-green-100 text-green-700" :
                  log.status === "failed" ? "bg-red-100 text-red-700" : "bg-yellow-100 text-yellow-700"
                }`}>
                  {log.status === "sent" ? "✓" : log.status === "failed" ? "✗" : "⏳"}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-foreground">{log.recipient_name}</p>
                    <Badge variant={log.status === "sent" ? "default" : "secondary"} className="text-[10px]">{log.status}</Badge>
                    {log.campaign_id && <Badge variant="outline" className="text-[10px]">Campaign</Badge>}
                  </div>
                  <p className="text-[10px] text-muted-foreground">
                    To: {log.recipient_phone} · By: {log.sender} · {new Date(log.created_at).toLocaleString("en-IN")}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground line-clamp-2 whitespace-pre-wrap">{log.message_body}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-2">
          <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-sm text-muted-foreground">Page {page + 1} of {totalPages}</span>
          <Button variant="outline" size="sm" disabled={page >= totalPages - 1} onClick={() => setPage(page + 1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </AppLayout>
  );
}
