import { useState, useEffect, useMemo } from "react";
import AppLayout from "@/components/layout/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Search, ChevronLeft, ChevronRight, Loader2, Activity, History, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

const ACTION_COLORS: Record<string, string> = {
  maid_added: "bg-green-100 text-green-700",
  client_added: "bg-blue-100 text-blue-700",
  maid_edited: "bg-yellow-100 text-yellow-700",
  client_edited: "bg-orange-100 text-orange-700",
  match_searched: "bg-purple-100 text-purple-700",
  profile_viewed: "bg-gray-100 text-gray-700",
  data_exported: "bg-red-100 text-red-700",
  chat_action: "bg-cyan-100 text-cyan-700",
};

const ACTION_LABELS: Record<string, string> = {
  maid_added: "Maid Added",
  client_added: "Client Added",
  maid_edited: "Maid Edited",
  client_edited: "Client Edited",
  match_searched: "Match Searched",
  profile_viewed: "Profile Viewed",
  data_exported: "Data Exported",
  chat_action: "Chat Action",
};

const ENTITY_ROUTE: Record<string, (id: string) => string> = {
  maid: (id) => `/maid/${id}`,
  client: (id) => `/client/${id}`,
  contract: (id) => `/contract/${id}`,
  requirement: (id) => `/client/${id}`, // requirements show inside client profile
};

const ENTITY_COLORS: Record<string, string> = {
  maid: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  client: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  contract: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
  requirement: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
};

const PAGE_SIZE = 25;

export default function ActivityLogs() {
  return (
    <AppLayout>
      <div className="mb-4 flex items-center gap-2">
        <Activity className="h-5 w-5 text-primary" />
        <h2 className="text-xl font-bold text-foreground">Logs</h2>
      </div>

      <Tabs defaultValue="changes" className="space-y-4">
        <TabsList>
          <TabsTrigger value="changes" className="gap-1.5">
            <History className="h-3.5 w-3.5" /> Field Changes
          </TabsTrigger>
          <TabsTrigger value="activity" className="gap-1.5">
            <Activity className="h-3.5 w-3.5" /> Activity
          </TabsTrigger>
        </TabsList>

        <TabsContent value="changes"><ChangeLogsTab /></TabsContent>
        <TabsContent value="activity"><ActivityTab /></TabsContent>
      </Tabs>
    </AppLayout>
  );
}

/* ──────────────────────────────────────────────────────────────────────── */
/* Field Changes — driven by change_logs (canonical inline-edit audit)      */
/* ──────────────────────────────────────────────────────────────────────── */

function ChangeLogsTab() {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [entityFilter, setEntityFilter] = useState("all");
  const [page, setPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);

  useEffect(() => { fetch(); /* eslint-disable-next-line */ }, [page, entityFilter]);

  const fetch = async () => {
    setLoading(true);
    let q = supabase
      .from("change_logs")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
    if (entityFilter !== "all") q = q.eq("entity_type", entityFilter);
    const { data, count } = await q;
    setLogs(data || []);
    setTotalCount(count || 0);
    setLoading(false);
  };

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    if (!s) return logs;
    return logs.filter((l) =>
      [l.field_name, l.reason, l.changed_by, l.old_value, l.new_value]
        .filter(Boolean).some((v: string) => String(v).toLowerCase().includes(s))
    );
  }, [logs, search]);

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  return (
    <>
      <Card className="mb-3">
        <CardContent className="p-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search field, reason, value, user..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 h-9"
              />
            </div>
            <Select value={entityFilter} onValueChange={(v) => { setEntityFilter(v); setPage(0); }}>
              <SelectTrigger className="w-[160px] h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All entities</SelectItem>
                <SelectItem value="maid">Maid</SelectItem>
                <SelectItem value="client">Client</SelectItem>
                <SelectItem value="contract">Contract</SelectItem>
                <SelectItem value="requirement">Requirement</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
          ) : filtered.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">No field changes recorded yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[120px]">When</TableHead>
                  <TableHead className="w-[90px]">Entity</TableHead>
                  <TableHead className="w-[200px]">Field</TableHead>
                  <TableHead>Change</TableHead>
                  <TableHead className="w-[180px]">Reason</TableHead>
                  <TableHead className="w-[90px]">By</TableHead>
                  <TableHead className="w-[60px]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((log) => {
                  const route = ENTITY_ROUTE[log.entity_type]?.(log.entity_id);
                  return (
                    <TableRow key={log.id}>
                      <TableCell className="text-[11px] text-muted-foreground whitespace-nowrap">
                        {new Date(log.created_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}{" "}
                        {new Date(log.created_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className={`text-[10px] capitalize ${ENTITY_COLORS[log.entity_type] || ""}`}>
                          {log.entity_type}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs font-mono text-foreground truncate max-w-[200px]">{log.field_name}</TableCell>
                      <TableCell className="text-xs">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-muted-foreground line-through truncate max-w-[140px]">{log.old_value || "—"}</span>
                          <ArrowRight className="h-3 w-3 shrink-0 text-muted-foreground" />
                          <span className="font-medium text-foreground truncate max-w-[180px]">{log.new_value || "—"}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs italic text-muted-foreground truncate max-w-[180px]">{log.reason || "—"}</TableCell>
                      <TableCell className="text-xs font-medium">{log.changed_by}</TableCell>
                      <TableCell>
                        {route && (
                          <Link to={route}>
                            <Button size="sm" variant="ghost" className="h-7 px-2 text-[10px]">Open</Button>
                          </Link>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {totalPages > 1 && (
        <div className="mt-3 flex items-center justify-between">
          <p className="text-xs text-muted-foreground">Page {page + 1} of {totalPages} ({totalCount} total)</p>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}><ChevronLeft className="h-4 w-4" /></Button>
            <Button size="sm" variant="outline" disabled={page >= totalPages - 1} onClick={() => setPage(page + 1)}><ChevronRight className="h-4 w-4" /></Button>
          </div>
        </div>
      )}
    </>
  );
}

/* ──────────────────────────────────────────────────────────────────────── */
/* Activity tab — legacy activity_logs                                      */
/* ──────────────────────────────────────────────────────────────────────── */

function ActivityTab() {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [page, setPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);

  useEffect(() => { fetchLogs(); /* eslint-disable-next-line */ }, [page, actionFilter]);

  const fetchLogs = async () => {
    setLoading(true);
    let query = supabase
      .from("activity_logs")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
    if (actionFilter !== "all") query = query.eq("action_type", actionFilter);
    const { data, count } = await query;
    setLogs(data || []);
    setTotalCount(count || 0);
    setLoading(false);
  };

  const filtered = search
    ? logs.filter((l) =>
        l.description?.toLowerCase().includes(search.toLowerCase()) ||
        l.user_name?.toLowerCase().includes(search.toLowerCase())
      )
    : logs;

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  return (
    <>
      <Card className="mb-3">
        <CardContent className="p-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Search logs..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10 h-9" />
            </div>
            <Select value={actionFilter} onValueChange={(v) => { setActionFilter(v); setPage(0); }}>
              <SelectTrigger className="w-[180px] h-9"><SelectValue placeholder="Filter by action" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Actions</SelectItem>
                {Object.entries(ACTION_LABELS).map(([key, label]) => (
                  <SelectItem key={key} value={key}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
          ) : filtered.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">No activity logs found.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[140px]">Time</TableHead>
                  <TableHead className="w-[100px]">User</TableHead>
                  <TableHead className="w-[130px]">Action</TableHead>
                  <TableHead>Description</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="text-xs text-muted-foreground">
                      {new Date(log.created_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}{" "}
                      {new Date(log.created_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                    </TableCell>
                    <TableCell className="text-xs font-medium">{log.user_name}</TableCell>
                    <TableCell>
                      <Badge variant="secondary" className={`text-[10px] ${ACTION_COLORS[log.action_type] || ""}`}>
                        {ACTION_LABELS[log.action_type] || log.action_type}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-[300px] truncate">{log.description}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {totalPages > 1 && (
        <div className="mt-3 flex items-center justify-between">
          <p className="text-xs text-muted-foreground">Page {page + 1} of {totalPages} ({totalCount} total)</p>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}><ChevronLeft className="h-4 w-4" /></Button>
            <Button size="sm" variant="outline" disabled={page >= totalPages - 1} onClick={() => setPage(page + 1)}><ChevronRight className="h-4 w-4" /></Button>
          </div>
        </div>
      )}
    </>
  );
}
