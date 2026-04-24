import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import CreateContractDialog from "@/components/shared/CreateContractDialog";
import { useToast } from "@/hooks/use-toast";

interface Props {
  open: boolean;
  onClose: () => void;
  clientId: string;
  onCreated?: () => void;
}

/**
 * Picker shown from the Client Profile "Create Contract" button.
 * Lets the user pick which requirement + maid the contract is for,
 * then opens the existing CreateContractDialog.
 */
export default function ContractTriggerPicker({ open, onClose, clientId, onCreated }: Props) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [requirements, setRequirements] = useState<any[]>([]);
  const [maids, setMaids] = useState<any[]>([]);
  const [reqId, setReqId] = useState("");
  const [maidId, setMaidId] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  useEffect(() => {
    if (!open) return;
    const fetch = async () => {
      setLoading(true);
      const [{ data: reqs }, { data: assignments }] = await Promise.all([
        supabase
          .from("client_requirements")
          .select("id, service_type, status, assigned_maid_id, work_type")
          .eq("client_id", clientId)
          .order("created_at", { ascending: false }),
        supabase
          .from("client_maid_assignments")
          .select("maid_id")
          .eq("client_id", clientId)
          .eq("status", "active"),
      ]);
      setRequirements(reqs || []);

      // Build candidate maid list: any maid assigned to this client OR set on a requirement
      const ids = new Set<string>();
      (reqs || []).forEach((r: any) => r.assigned_maid_id && ids.add(r.assigned_maid_id));
      (assignments || []).forEach((a: any) => a.maid_id && ids.add(a.maid_id));

      let maidRows: any[] = [];
      if (ids.size > 0) {
        const { data: m } = await supabase
          .from("maids")
          .select("id, name, phone")
          .in("id", Array.from(ids));
        maidRows = m || [];
      }
      setMaids(maidRows);

      // Sensible defaults
      const firstReq = (reqs || [])[0];
      if (firstReq) setReqId(firstReq.id);
      const firstMaid = firstReq?.assigned_maid_id || maidRows[0]?.id || "";
      if (firstMaid) setMaidId(firstMaid);
      setLoading(false);
    };
    fetch();
  }, [open, clientId]);

  const handleProceed = () => {
    if (!reqId) { toast({ title: "Select a requirement", variant: "destructive" }); return; }
    if (!maidId) {
      toast({
        title: "No maid available",
        description: "Assign a maid to a requirement first (use Auto Match).",
        variant: "destructive",
      });
      return;
    }
    setShowCreate(true);
  };

  return (
    <>
      <Dialog open={open && !showCreate} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm">📄 Create Contract</DialogTitle>
          </DialogHeader>
          {loading ? (
            <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
          ) : requirements.length === 0 ? (
            <p className="text-xs text-muted-foreground py-2">
              No requirements yet. Add a requirement before creating a contract.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Requirement *</Label>
                <Select value={reqId} onValueChange={(v) => {
                  setReqId(v);
                  const r = requirements.find((x: any) => x.id === v);
                  if (r?.assigned_maid_id) setMaidId(r.assigned_maid_id);
                }}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {requirements.map((r: any) => (
                      <SelectItem key={r.id} value={r.id}>
                        {r.service_type} • {r.work_type?.replace(/_/g, " ")} • {r.status}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Maid *</Label>
                {maids.length === 0 ? (
                  <p className="text-xs text-destructive">No maid assigned. Use Auto Match on a requirement first.</p>
                ) : (
                  <Select value={maidId} onValueChange={setMaidId}>
                    <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select maid..." /></SelectTrigger>
                    <SelectContent>
                      {maids.map((m: any) => (
                        <SelectItem key={m.id} value={m.id}>{m.name} • {m.phone}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
            <Button size="sm" onClick={handleProceed} disabled={loading || !reqId || !maidId}>
              Continue
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {showCreate && (
        <CreateContractDialog
          open={showCreate}
          onClose={() => { setShowCreate(false); onClose(); }}
          clientId={clientId}
          maidId={maidId}
          requirementId={reqId}
          onCreated={() => { setShowCreate(false); onClose(); onCreated?.(); }}
        />
      )}
    </>
  );
}
