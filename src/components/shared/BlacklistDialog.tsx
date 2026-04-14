import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertTriangle, ShieldBan } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { logActivity } from "@/lib/activityLogger";

const BLACKLIST_REASONS = [
  "Fraud / Scam",
  "Abusive Behavior",
  "Non-Payment",
  "Theft",
  "Repeated Complaints",
  "Policy Violation",
  "Other",
];

interface Props {
  open: boolean;
  onClose: () => void;
  entityType: "maid" | "client";
  entityId: string;
  entityName: string;
  isBlacklisted: boolean;
  onUpdated: (blacklisted: boolean) => void;
}

export default function BlacklistDialog({ open, onClose, entityType, entityId, entityName, isBlacklisted, onUpdated }: Props) {
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const table = entityType === "maid" ? "maids" : "clients";

  const handleBlacklist = async () => {
    if (!reason) {
      toast({ title: "Please select a reason", variant: "destructive" });
      return;
    }
    setSaving(true);
    const { error } = await supabase.from(table).update({
      is_blacklisted: true,
      blacklist_reason: reason,
      blacklist_notes: notes || null,
      blacklisted_at: new Date().toISOString(),
      blacklisted_by: "Admin",
    } as any).eq("id", entityId);

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      logActivity("blacklisted", `Blacklisted ${entityType} "${entityName}": ${reason}`, entityType, entityId);
      toast({ title: `🚫 ${entityName} has been blacklisted` });
      onUpdated(true);
      onClose();
    }
    setSaving(false);
  };

  const handleUnblacklist = async () => {
    setSaving(true);
    const { error } = await supabase.from(table).update({
      is_blacklisted: false,
      blacklist_reason: null,
      blacklist_notes: null,
      blacklisted_at: null,
      blacklisted_by: null,
    } as any).eq("id", entityId);

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      logActivity("unblacklisted", `Removed blacklist from ${entityType} "${entityName}"`, entityType, entityId);
      toast({ title: `✅ ${entityName} blacklist removed` });
      onUpdated(false);
      onClose();
    }
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {isBlacklisted ? (
              <><ShieldBan className="h-5 w-5 text-destructive" /> Remove Blacklist</>
            ) : (
              <><AlertTriangle className="h-5 w-5 text-destructive" /> Blacklist {entityType === "maid" ? "Maid" : "Client"}</>
            )}
          </DialogTitle>
          <DialogDescription>
            {isBlacklisted
              ? `Are you sure you want to remove ${entityName} from the blacklist?`
              : `This will mark ${entityName} as blacklisted. They will be excluded from matching and sharing.`}
          </DialogDescription>
        </DialogHeader>

        {!isBlacklisted && (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Reason *</Label>
              <Select value={reason} onValueChange={setReason}>
                <SelectTrigger><SelectValue placeholder="Select reason..." /></SelectTrigger>
                <SelectContent>
                  {BLACKLIST_REASONS.map((r) => (
                    <SelectItem key={r} value={r}>{r}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Notes (optional)</Label>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Additional details..." rows={2} />
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          {isBlacklisted ? (
            <Button onClick={handleUnblacklist} disabled={saving}>
              {saving ? "Removing..." : "Remove Blacklist"}
            </Button>
          ) : (
            <Button variant="destructive" onClick={handleBlacklist} disabled={saving}>
              {saving ? "Saving..." : "🚫 Blacklist"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
