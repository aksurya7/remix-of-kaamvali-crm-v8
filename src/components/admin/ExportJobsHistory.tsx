import { useEffect, useState } from "react";
import { Loader2, Download, RefreshCw, CheckCircle2, XCircle, Clock } from "lucide-react";
import { format } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";

interface ExportJob {
  id: string;
  entity: string;
  profile_name: string | null;
  status: "processing" | "ready" | "failed";
  file_url: string | null;
  row_count: number;
  error_message: string | null;
  created_by: string;
  created_at: string;
  completed_at: string | null;
}

const ENTITY_LABEL: Record<string, string> = {
  maids: "Maids",
  clients: "Clients",
  requirements: "Clients + Requirements",
};

export default function ExportJobsHistory({ refreshKey = 0 }: { refreshKey?: number }) {
  const [jobs, setJobs] = useState<ExportJob[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("export_jobs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(20);
    setJobs((data || []) as ExportJob[]);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [refreshKey]);

  // Auto-refresh while any job is processing
  useEffect(() => {
    const hasProcessing = jobs.some((j) => j.status === "processing");
    if (!hasProcessing) return;
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [jobs]);

  const renderStatus = (s: ExportJob["status"]) => {
    if (s === "ready")
      return (
        <Badge variant="default" className="gap-1 bg-emerald-600 hover:bg-emerald-600 text-xs">
          <CheckCircle2 className="h-3 w-3" /> Ready
        </Badge>
      );
    if (s === "failed")
      return (
        <Badge variant="destructive" className="gap-1 text-xs">
          <XCircle className="h-3 w-3" /> Failed
        </Badge>
      );
    return (
      <Badge variant="secondary" className="gap-1 text-xs">
        <Clock className="h-3 w-3 animate-pulse" /> Processing
      </Badge>
    );
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm">Export History</CardTitle>
        <Button size="sm" variant="ghost" onClick={load}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
        </Button>
      </CardHeader>
      <CardContent>
        {loading && jobs.length === 0 ? (
          <div className="flex justify-center py-6">
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          </div>
        ) : jobs.length === 0 ? (
          <p className="py-4 text-center text-xs text-muted-foreground">No export jobs yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-left text-muted-foreground">
                <tr>
                  <th className="py-2 pr-2 font-medium">Entity</th>
                  <th className="py-2 pr-2 font-medium">Profile</th>
                  <th className="py-2 pr-2 font-medium">Status</th>
                  <th className="py-2 pr-2 font-medium">Rows</th>
                  <th className="py-2 pr-2 font-medium">Created</th>
                  <th className="py-2 pr-2 font-medium">By</th>
                  <th className="py-2 pr-2 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((j) => (
                  <tr key={j.id} className="border-t border-border">
                    <td className="py-2 pr-2 text-foreground">{ENTITY_LABEL[j.entity] || j.entity}</td>
                    <td className="py-2 pr-2 text-muted-foreground">{j.profile_name || "—"}</td>
                    <td className="py-2 pr-2">{renderStatus(j.status)}</td>
                    <td className="py-2 pr-2 text-muted-foreground">{j.row_count || "—"}</td>
                    <td className="py-2 pr-2 text-muted-foreground">
                      {format(new Date(j.created_at), "dd MMM HH:mm")}
                    </td>
                    <td className="py-2 pr-2 text-muted-foreground">{j.created_by}</td>
                    <td className="py-2 pr-2 text-right">
                      {j.status === "ready" && j.file_url ? (
                        <Button asChild size="sm" variant="outline">
                          <a href={j.file_url} target="_blank" rel="noreferrer" download>
                            <Download className="mr-1 h-3 w-3" /> Download
                          </a>
                        </Button>
                      ) : j.status === "failed" ? (
                        <span className="text-[11px] text-destructive" title={j.error_message || ""}>
                          {j.error_message?.slice(0, 40) || "Error"}
                        </span>
                      ) : (
                        <span className="text-[11px] text-muted-foreground">…</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
