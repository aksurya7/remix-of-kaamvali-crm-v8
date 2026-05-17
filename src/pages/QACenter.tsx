import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { getQueryMetrics, subscribeQueryMetrics, summarizeByEntity, clearQueryMetrics } from "@/lib/perf/queryMetrics";
import AppLayout from "@/components/layout/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { useUserRole, AppRole } from "@/hooks/useUserRole";
import { Navigate } from "react-router-dom";
import { toast } from "@/hooks/use-toast";
import { Loader2, RefreshCw, Plus, Activity, Shield, Gauge, AlertTriangle, ClipboardCheck, Bug } from "lucide-react";

type Health = Record<string, number | string | null>;

const SIMULATED_ROLES: AppRole[] = ["admin", "manager_head", "manager", "caller"];

const SIDEBAR_BY_ROLE: Record<AppRole, string[]> = {
  admin: ["Dashboard", "Add Maid", "Maids", "Clients", "Contracts", "Explorer", "Tasks", "Replacements", "Genie", "Import / Export", "Reminders", "Logs", "Messages", "Trash", "Settings", "QA Center"],
  manager_head: ["Dashboard", "Add Maid", "Maids", "Clients", "Contracts", "Explorer", "Tasks", "Replacements", "Genie", "Import / Export", "Reminders", "Logs", "Messages", "Trash", "Settings"],
  manager: ["Dashboard", "Add Maid", "Maids", "Clients", "Contracts", "Explorer", "Tasks", "Replacements", "Genie", "Import / Export", "Reminders", "Logs", "Messages", "Trash", "Settings"],
  caller: ["Dashboard", "Add Maid", "Maids", "Clients", "Contracts", "Explorer", "Tasks", "Replacements", "Genie", "Reminders", "Logs", "Messages", "Trash", "Settings"],
};

const ROUTES_BY_ROLE: Record<AppRole, string[]> = {
  admin: ["/", "/register", "/maids", "/clients", "/contracts", "/explorer", "/tasks", "/replacements", "/chat", "/import-export", "/admin/*", "/qa-center"],
  manager_head: ["/", "/register", "/maids", "/clients", "/contracts", "/explorer", "/tasks", "/replacements", "/chat", "/import-export", "/admin/*"],
  manager: ["/", "/register", "/maids", "/clients", "/contracts", "/explorer", "/tasks", "/replacements", "/chat", "/import-export", "/admin/*"],
  caller: ["/", "/register", "/maids", "/clients", "/contracts", "/explorer", "/tasks", "/replacements", "/chat", "/admin/* (limited)"],
};

const TECH_DEBT = [
  { item: "DEV_BYPASS_AUTH enabled in ProtectedRoute + auto-login in useAuth", severity: "critical" },
  { item: "RLS policies use USING(true) — pending ownership lockdown", severity: "high" },
  { item: "Exports bucket not yet using signed URLs", severity: "high" },
  { item: "Couple-worker filters still partially client-side", severity: "medium" },
  { item: "PII masking pending on public profile endpoints", severity: "medium" },
  { item: "No audit on bulk delete actions yet", severity: "medium" },
];

const CHECKLIST_SECTIONS = [
  "1. Test Environment Setup",
  "2. Role-Based Testing",
  "3. Module Visibility Matrix",
  "4. Ownership & Cross-User Visibility",
  "5. Filter Engine (MaidList)",
  "6. End-to-End Contract Workflow",
  "7. Export Testing",
  "8. Performance Testing",
  "9. Edge Cases",
  "10. Mobile Responsiveness Audit",
  "11. Technical Debt Tracker",
  "12. Exit Criteria",
];

interface QaIssue {
  id: string;
  module: string;
  severity: string;
  title: string;
  repro_steps: string | null;
  notes: string | null;
  status: string;
  reporter: string;
  created_at: string;
}

interface ChecklistState {
  [key: string]: { status: "todo" | "done" | "blocked"; note: string };
}

const CHECKLIST_KEY = "qa-checklist-state-v1";

export default function QACenter() {
  const { role, loading: roleLoading, isAdmin } = useUserRole();
  const [simRole, setSimRole] = useState<AppRole>("admin");
  const [health, setHealth] = useState<Health>({});
  const [healthLoading, setHealthLoading] = useState(false);
  const [perf, setPerf] = useState<Record<string, number | null>>({});
  const [perfLoading, setPerfLoading] = useState(false);
  const [issues, setIssues] = useState<QaIssue[]>([]);
  const [checklist, setChecklist] = useState<ChecklistState>(() => {
    try { return JSON.parse(localStorage.getItem(CHECKLIST_KEY) || "{}"); } catch { return {}; }
  });

  // Issue form state
  const [newIssue, setNewIssue] = useState({ module: "", severity: "medium", title: "", repro_steps: "", notes: "", status: "open" });

  useEffect(() => {
    localStorage.setItem(CHECKLIST_KEY, JSON.stringify(checklist));
  }, [checklist]);

  const loadHealth = async () => {
    setHealthLoading(true);
    try {
      const tables = ["maids", "clients", "client_requirements", "contracts", "manual_tasks", "replacement_requests", "revenue_entries", "activity_logs", "export_jobs"] as const;
      const counts: Health = {};
      await Promise.all(tables.map(async (t) => {
        const { count } = await supabase.from(t as any).select("id", { count: "exact", head: true });
        counts[t] = count ?? 0;
      }));

      const latest = async (table: string, col = "created_at") => {
        const { data } = await supabase.from(table as any).select(col).order(col, { ascending: false }).limit(1).maybeSingle();
        return (data as any)?.[col] ?? null;
      };
      counts["last_import"] = await latest("import_logs");
      counts["last_export"] = await latest("export_jobs");
      counts["last_contract"] = await latest("contracts");
      counts["last_replacement"] = await latest("replacement_requests");
      setHealth(counts);
    } finally {
      setHealthLoading(false);
    }
  };

  const runPerf = async () => {
    setPerfLoading(true);
    try {
      const time = async (fn: () => PromiseLike<any>) => {
        const t0 = performance.now();
        await fn();
        return Math.round(performance.now() - t0);
      };
      const results: Record<string, number> = {};
      results["MaidList query (50)"] = await time(() => supabase.from("maids").select("id,name,phone,status").limit(50));
      results["Dashboard aggregate"] = await time(async () => {
        await Promise.all([
          supabase.from("clients").select("id", { count: "exact", head: true }),
          supabase.from("maids").select("id", { count: "exact", head: true }),
          supabase.from("contracts").select("id", { count: "exact", head: true }),
        ]);
      });
      results["Contract list (100)"] = await time(() => supabase.from("contracts").select("*").limit(100));
      results["Filter query (active maids)"] = await time(() => supabase.from("maids").select("id,name").eq("status", "active").limit(100));
      results["Revenue aggregate"] = await time(() => supabase.from("revenue_entries").select("amount").limit(500));
      setPerf(results);
    } finally {
      setPerfLoading(false);
    }
  };

  const loadIssues = async () => {
    const { data } = await supabase.from("qa_issues").select("*").order("created_at", { ascending: false });
    setIssues((data as QaIssue[]) || []);
  };

  useEffect(() => {
    if (isAdmin) { loadHealth(); loadIssues(); }
  }, [isAdmin]);

  const createIssue = async () => {
    if (!newIssue.title || !newIssue.module) {
      toast({ title: "Module and title required", variant: "destructive" });
      return;
    }
    const { error } = await supabase.from("qa_issues").insert(newIssue);
    if (error) { toast({ title: "Failed", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Issue logged" });
    setNewIssue({ module: "", severity: "medium", title: "", repro_steps: "", notes: "", status: "open" });
    loadIssues();
  };

  const updateIssueStatus = async (id: string, status: string) => {
    await supabase.from("qa_issues").update({ status }).eq("id", id);
    loadIssues();
  };

  const sevColor = (s: string) => ({ critical: "destructive", high: "destructive", medium: "default", low: "secondary" } as any)[s] || "default";

  if (roleLoading) return <AppLayout><div className="flex items-center justify-center p-12"><Loader2 className="h-6 w-6 animate-spin" /></div></AppLayout>;
  if (!isAdmin) return <Navigate to="/" replace />;

  return (
    <AppLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold flex items-center gap-2"><ClipboardCheck className="h-5 w-5" /> QA Center</h1>
            <p className="text-xs text-muted-foreground">Phase D.1 stabilization control — admin-only</p>
          </div>
          <Badge variant="outline">Real role: {role}</Badge>
        </div>

        <Tabs defaultValue="health">
          <TabsList className="flex-wrap">
            <TabsTrigger value="health"><Activity className="h-3.5 w-3.5 mr-1" />Health</TabsTrigger>
            <TabsTrigger value="role"><Shield className="h-3.5 w-3.5 mr-1" />Role Tester</TabsTrigger>
            <TabsTrigger value="perf"><Gauge className="h-3.5 w-3.5 mr-1" />Performance</TabsTrigger>
            <TabsTrigger value="debt"><AlertTriangle className="h-3.5 w-3.5 mr-1" />Tech Debt</TabsTrigger>
            <TabsTrigger value="checklist"><ClipboardCheck className="h-3.5 w-3.5 mr-1" />Checklist</TabsTrigger>
            <TabsTrigger value="issues"><Bug className="h-3.5 w-3.5 mr-1" />Issues</TabsTrigger>
          </TabsList>

          {/* HEALTH */}
          <TabsContent value="health" className="space-y-3">
            <div className="flex justify-end">
              <Button size="sm" variant="outline" onClick={loadHealth} disabled={healthLoading}>
                <RefreshCw className={`h-3.5 w-3.5 mr-1 ${healthLoading ? "animate-spin" : ""}`} />Refresh
              </Button>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {Object.entries(health).map(([k, v]) => (
                <Card key={k}>
                  <CardContent className="p-3">
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{k.replace(/_/g, " ")}</div>
                    <div className="text-lg font-semibold mt-1 truncate">
                      {typeof v === "number" ? v.toLocaleString() : v ? new Date(v as string).toLocaleString() : "—"}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* ROLE TESTER */}
          <TabsContent value="role" className="space-y-3">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Simulate role visibility</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <Select value={simRole} onValueChange={(v) => setSimRole(v as AppRole)}>
                  <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
                  <SelectContent>{SIMULATED_ROLES.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
                </Select>
                <div className="grid md:grid-cols-2 gap-3">
                  <div>
                    <div className="text-xs font-semibold mb-2">Sidebar items</div>
                    <div className="flex flex-wrap gap-1">
                      {SIDEBAR_BY_ROLE[simRole].map(s => <Badge key={s} variant="secondary" className="text-[10px]">{s}</Badge>)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-semibold mb-2">Accessible routes</div>
                    <div className="flex flex-wrap gap-1">
                      {ROUTES_BY_ROLE[simRole].map(r => <Badge key={r} variant="outline" className="text-[10px] font-mono">{r}</Badge>)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-semibold mb-2">Imports / Exports</div>
                    <div className="text-xs text-muted-foreground">
                      {simRole === "caller" ? "❌ No access" : "✅ Allowed (admin/manager_head/manager)"}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-semibold mb-2">Dashboard cards</div>
                    <div className="text-xs text-muted-foreground">
                      {simRole === "admin" ? "All cards incl. Revenue" : simRole === "caller" ? "Limited ops cards only" : "All except revenue financials"}
                    </div>
                  </div>
                </div>
                <div className="text-[11px] text-muted-foreground border-t pt-2">
                  Note: visual simulation only — does not switch your actual session.
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* PERFORMANCE */}
          <TabsContent value="perf" className="space-y-3">
            <div className="flex justify-end">
              <Button size="sm" onClick={runPerf} disabled={perfLoading}>
                {perfLoading ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <Gauge className="h-3.5 w-3.5 mr-1" />}Run benchmarks
              </Button>
            </div>
            <Card><CardContent className="p-0">
              <Table>
                <TableHeader><TableRow><TableHead>Query</TableHead><TableHead className="text-right">Time (ms)</TableHead><TableHead>Verdict</TableHead></TableRow></TableHeader>
                <TableBody>
                  {Object.keys(perf).length === 0 && <TableRow><TableCell colSpan={3} className="text-center text-xs text-muted-foreground py-6">Click "Run benchmarks"</TableCell></TableRow>}
                  {Object.entries(perf).map(([k, v]) => (
                    <TableRow key={k}>
                      <TableCell className="text-xs">{k}</TableCell>
                      <TableCell className="text-right font-mono">{v}</TableCell>
                      <TableCell><Badge variant={(v ?? 0) < 300 ? "default" : (v ?? 0) < 800 ? "secondary" : "destructive"}>{(v ?? 0) < 300 ? "fast" : (v ?? 0) < 800 ? "ok" : "slow"}</Badge></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent></Card>

            <LiveQueryMetricsPanel />
          </TabsContent>

          {/* TECH DEBT */}
          <TabsContent value="debt" className="space-y-2">
            <Card><CardContent className="p-0">
              <Table>
                <TableHeader><TableRow><TableHead>Item</TableHead><TableHead>Severity</TableHead></TableRow></TableHeader>
                <TableBody>
                  {TECH_DEBT.map((d, i) => (
                    <TableRow key={i}><TableCell className="text-xs">{d.item}</TableCell><TableCell><Badge variant={sevColor(d.severity)}>{d.severity}</Badge></TableCell></TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent></Card>
          </TabsContent>

          {/* CHECKLIST */}
          <TabsContent value="checklist" className="space-y-2">
            <div className="text-xs text-muted-foreground">Source: <code>docs/PHASE_D1_SYSTEM_TEST_CHECKLIST.md</code></div>
            <Card><CardContent className="p-0">
              <Table>
                <TableHeader><TableRow><TableHead className="w-8"></TableHead><TableHead>Section</TableHead><TableHead>Status</TableHead><TableHead>Note</TableHead></TableRow></TableHeader>
                <TableBody>
                  {CHECKLIST_SECTIONS.map((s) => {
                    const cur = checklist[s] || { status: "todo", note: "" };
                    return (
                      <TableRow key={s}>
                        <TableCell>
                          <Checkbox checked={cur.status === "done"} onCheckedChange={(c) => setChecklist({ ...checklist, [s]: { ...cur, status: c ? "done" : "todo" } })} />
                        </TableCell>
                        <TableCell className="text-xs">{s}</TableCell>
                        <TableCell>
                          <Select value={cur.status} onValueChange={(v) => setChecklist({ ...checklist, [s]: { ...cur, status: v as any } })}>
                            <SelectTrigger className="h-7 w-28 text-xs"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="todo">Todo</SelectItem>
                              <SelectItem value="done">Done</SelectItem>
                              <SelectItem value="blocked">Blocked</SelectItem>
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          <Input className="h-7 text-xs" value={cur.note} placeholder="Note…" onChange={(e) => setChecklist({ ...checklist, [s]: { ...cur, note: e.target.value } })} />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent></Card>
          </TabsContent>

          {/* ISSUES */}
          <TabsContent value="issues" className="space-y-3">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Plus className="h-4 w-4" />Log new issue</CardTitle></CardHeader>
              <CardContent className="grid md:grid-cols-2 gap-2">
                <Input placeholder="Module (e.g. MaidList)" value={newIssue.module} onChange={(e) => setNewIssue({ ...newIssue, module: e.target.value })} />
                <Select value={newIssue.severity} onValueChange={(v) => setNewIssue({ ...newIssue, severity: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["critical", "high", "medium", "low"].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Input className="md:col-span-2" placeholder="Title / bug summary" value={newIssue.title} onChange={(e) => setNewIssue({ ...newIssue, title: e.target.value })} />
                <Textarea className="md:col-span-2" placeholder="Repro steps" value={newIssue.repro_steps} onChange={(e) => setNewIssue({ ...newIssue, repro_steps: e.target.value })} />
                <Textarea className="md:col-span-2" placeholder="Notes" value={newIssue.notes} onChange={(e) => setNewIssue({ ...newIssue, notes: e.target.value })} />
                <Button onClick={createIssue} className="md:col-span-2">Log issue</Button>
              </CardContent>
            </Card>

            <Card><CardContent className="p-0">
              <Table>
                <TableHeader><TableRow><TableHead>Module</TableHead><TableHead>Severity</TableHead><TableHead>Title</TableHead><TableHead>Status</TableHead><TableHead>Created</TableHead></TableRow></TableHeader>
                <TableBody>
                  {issues.length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-xs text-muted-foreground py-6">No issues logged</TableCell></TableRow>}
                  {issues.map(i => (
                    <TableRow key={i.id}>
                      <TableCell className="text-xs">{i.module}</TableCell>
                      <TableCell><Badge variant={sevColor(i.severity)}>{i.severity}</Badge></TableCell>
                      <TableCell className="text-xs">{i.title}</TableCell>
                      <TableCell>
                        <Select value={i.status} onValueChange={(v) => updateIssueStatus(i.id, v)}>
                          <SelectTrigger className="h-7 w-28 text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {["open", "in_progress", "blocked", "fixed", "wont_fix"].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{new Date(i.created_at).toLocaleString()}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent></Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}

function LiveQueryMetricsPanel() {
  const metrics = useSyncExternalStore(subscribeQueryMetrics, getQueryMetrics, getQueryMetrics);
  const summary = useMemo(() => summarizeByEntity(), [metrics]);
  const entries = Object.entries(summary);
  return (
    <Card>
      <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-sm flex items-center gap-2"><Gauge className="h-4 w-4" />Live query metrics (canonical lists)</CardTitle>
        <Button size="sm" variant="ghost" onClick={clearQueryMetrics} disabled={!metrics.length}>Clear</Button>
      </CardHeader>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Entity</TableHead>
              <TableHead className="text-right">Samples</TableHead>
              <TableHead className="text-right">Avg ms</TableHead>
              <TableHead className="text-right">Max ms</TableHead>
              <TableHead>Verdict</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {entries.length === 0 && (
              <TableRow><TableCell colSpan={5} className="text-center text-xs text-muted-foreground py-6">
                Browse Maids / Clients with filters to populate metrics.
              </TableCell></TableRow>
            )}
            {entries.map(([entity, s]) => {
              const avg = Math.round(s.avg);
              const verdict = avg < 300 ? "fast" : avg < 800 ? "ok" : "slow";
              const variant = (verdict === "fast" ? "default" : verdict === "ok" ? "secondary" : "destructive") as any;
              return (
                <TableRow key={entity}>
                  <TableCell className="text-xs font-mono">{entity}</TableCell>
                  <TableCell className="text-right font-mono">{s.count}</TableCell>
                  <TableCell className="text-right font-mono">{avg}</TableCell>
                  <TableCell className="text-right font-mono">{s.max}</TableCell>
                  <TableCell><Badge variant={variant}>{verdict}</Badge></TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        {metrics.length > 0 && (
          <div className="border-t p-2 text-[11px] text-muted-foreground">
            Recent: {metrics.slice(0, 8).map((m, i) => (
              <span key={i} className="mr-2 font-mono">{m.entity}:{m.durationMs}ms</span>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
