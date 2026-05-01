import { useEffect, useState } from "react";
import { format } from "date-fns";
import { Loader2, RefreshCw, History } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";

interface ImportLogRow {
  id: string;
  entity: "maid" | "client";
  rows_total: number;
  rows_success: number;
  rows_failed: number;
  rows_updated: number;
  suggestions_logged: number;
  created_by: string;
  notes: string | null;
  created_at: string;
}

export default function ImportHistory() {
  const [logs, setLogs] = useState<ImportLogRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("import_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(20);
    setLogs((data as any) || []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="flex items-center gap-2 text-sm">
          <History className="h-4 w-4 text-primary" /> Import History
        </CardTitle>
        <Button size="sm" variant="ghost" onClick={load} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
        </Button>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center justify-center py-6">
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          </div>
        ) : logs.length === 0 ? (
          <p className="py-4 text-center text-xs text-muted-foreground">
            No imports yet. Recent CSV imports will appear here.
          </p>
        ) : (
          <div className="space-y-1.5">
            {logs.map((l) => (
              <div
                key={l.id}
                className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-muted/30 px-3 py-2 text-xs"
              >
                <Badge variant="outline" className="capitalize">
                  {l.entity}
                </Badge>
                <span className="text-muted-foreground">
                  {format(new Date(l.created_at), "dd MMM yyyy HH:mm")}
                </span>
                <span className="text-foreground">
                  {l.rows_total} rows
                </span>
                <Badge className="bg-green-600 text-white hover:bg-green-600">
                  {l.rows_success} ok
                </Badge>
                {l.rows_updated > 0 && (
                  <Badge className="bg-blue-600 text-white hover:bg-blue-600">
                    {l.rows_updated} updated
                  </Badge>
                )}
                {l.rows_failed > 0 && (
                  <Badge variant="destructive">{l.rows_failed} failed</Badge>
                )}
                {l.suggestions_logged > 0 && (
                  <Badge variant="secondary">
                    {l.suggestions_logged} suggestions
                  </Badge>
                )}
                {l.notes && (
                  <span className="text-muted-foreground">· {l.notes}</span>
                )}
                <span className="ml-auto text-muted-foreground">{l.created_by}</span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
