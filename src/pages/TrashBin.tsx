import { useState, useEffect } from "react";
import AppLayout from "@/components/layout/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, RotateCcw, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { logActivity } from "@/lib/activityLogger";
import DeleteConfirmDialog from "@/components/DeleteConfirmDialog";

export default function TrashBin() {
  const [deletedMaids, setDeletedMaids] = useState<any[]>([]);
  const [deletedClients, setDeletedClients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [permDelete, setPermDelete] = useState<{ id: string; name: string; type: "maid" | "client" } | null>(null);
  const { toast } = useToast();

  useEffect(() => { fetchDeleted(); }, []);

  const fetchDeleted = async () => {
    setLoading(true);
    const [{ data: md }, { data: cd }] = await Promise.all([
      supabase.from("maids").select("*").not("deleted_at", "is", null).order("deleted_at", { ascending: false }),
      supabase.from("clients").select("*").not("deleted_at", "is", null).order("deleted_at", { ascending: false }),
    ]);
    setDeletedMaids(md || []);
    setDeletedClients(cd || []);
    setLoading(false);
  };

  const restore = async (type: "maid" | "client", id: string, name: string) => {
    const table = type === "maid" ? "maids" : "clients";
    await supabase.from(table).update({ deleted_at: null } as any).eq("id", id);
    logActivity("record_restored", `Restored ${type} "${name}"`, type);
    toast({ title: `${name} restored ✅` });
    fetchDeleted();
  };

  const permanentDelete = async (type: "maid" | "client", id: string, name: string) => {
    const table = type === "maid" ? "maids" : "clients";
    await supabase.from(table).delete().eq("id", id);
    logActivity("record_permanently_deleted", `Permanently deleted ${type} "${name}"`, type);
    toast({ title: `${name} permanently deleted`, variant: "destructive" });
    fetchDeleted();
  };

  const getDaysLeft = (deletedAt: string) => {
    const days = 30 - Math.floor((Date.now() - new Date(deletedAt).getTime()) / (1000 * 60 * 60 * 24));
    return Math.max(0, days);
  };

  if (loading) return <AppLayout><div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div></AppLayout>;

  return (
    <AppLayout>
      <div className="mb-4">
        <h2 className="text-xl font-bold text-foreground">🗑️ Trash / Recycle Bin</h2>
        <p className="text-sm text-muted-foreground">Deleted records are kept for 30 days before permanent removal.</p>
      </div>

      <Tabs defaultValue="maids">
        <TabsList className="mb-4">
          <TabsTrigger value="maids">Maids ({deletedMaids.length})</TabsTrigger>
          <TabsTrigger value="clients">Clients ({deletedClients.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="maids">
          {deletedMaids.length === 0 ? (
            <Card><CardContent className="p-8 text-center text-muted-foreground">No deleted maids</CardContent></Card>
          ) : (
            <div className="space-y-3">
              {deletedMaids.map((m) => (
                <Card key={m.id}>
                  <CardContent className="flex items-center justify-between p-4">
                    <div>
                      <p className="font-medium text-foreground">{m.name}</p>
                      <p className="text-xs text-muted-foreground">{m.phone} · {m.work_area}</p>
                      <Badge variant="secondary" className="mt-1 text-[10px]">
                        {getDaysLeft(m.deleted_at)} days left
                      </Badge>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => restore("maid", m.id, m.name)}>
                        <RotateCcw className="mr-1 h-3 w-3" /> Restore
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => setPermDelete({ id: m.id, name: m.name, type: "maid" })}>
                        <Trash2 className="mr-1 h-3 w-3" /> Delete Forever
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="clients">
          {deletedClients.length === 0 ? (
            <Card><CardContent className="p-8 text-center text-muted-foreground">No deleted clients</CardContent></Card>
          ) : (
            <div className="space-y-3">
              {deletedClients.map((c) => (
                <Card key={c.id}>
                  <CardContent className="flex items-center justify-between p-4">
                    <div>
                      <p className="font-medium text-foreground">{c.client_name}</p>
                      <p className="text-xs text-muted-foreground">{c.phone} · {c.location}</p>
                      <Badge variant="secondary" className="mt-1 text-[10px]">
                        {getDaysLeft(c.deleted_at)} days left
                      </Badge>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => restore("client", c.id, c.client_name)}>
                        <RotateCcw className="mr-1 h-3 w-3" /> Restore
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => setPermDelete({ id: c.id, name: c.client_name, type: "client" })}>
                        <Trash2 className="mr-1 h-3 w-3" /> Delete Forever
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {permDelete && (
        <DeleteConfirmDialog
          open={!!permDelete}
          onClose={() => setPermDelete(null)}
          onConfirm={() => permanentDelete(permDelete.type, permDelete.id, permDelete.name)}
          entityName={permDelete.name}
          entityType={permDelete.type}
          isPermanent
        />
      )}
    </AppLayout>
  );
}
