import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Loader2 } from "lucide-react";

interface Props {
  entityType: "maid" | "client" | "contract" | "requirement";
  entityId: string;
  entityName?: string;
  open: boolean;
  onClose?: () => void;
  onOpenChange?: (open: boolean) => void;
}

export default function ChangeLogViewer({ entityType, entityId, entityName, open, onClose, onOpenChange }: Props) {

  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    supabase
      .from("change_logs")
      .select("*")
      .eq("entity_type", entityType)
      .eq("entity_id", entityId)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setLogs(data || []);
        setLoading(false);
      });
  }, [open, entityType, entityId]);

  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange?.(o); if (!o) onClose?.(); }}>
      <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Change History{entityName ? ` — ${entityName}` : ""}</DialogTitle>

          <DialogDescription>{logs.length} change(s) recorded</DialogDescription>
        </DialogHeader>
        {loading ? (
          <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
        ) : logs.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6">No changes recorded yet.</p>
        ) : (
          <div className="space-y-3">
            {logs.map((log) => (
              <div key={log.id} className="rounded-md border p-3">
                <div className="flex items-center justify-between mb-1">
                  <Badge variant="outline" className="text-[10px]">{log.field_name}</Badge>
                  <span className="text-[10px] text-muted-foreground">{new Date(log.created_at).toLocaleString()}</span>
                </div>
                <div className="flex gap-2 text-xs">
                  <span className="text-muted-foreground line-through">{log.old_value || "—"}</span>
                  <span>→</span>
                  <span className="font-medium text-foreground">{log.new_value || "—"}</span>
                </div>
                <p className="mt-1 text-[10px] text-muted-foreground">
                  By {log.changed_by} · Reason: <span className="italic">{log.reason}</span>
                </p>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
