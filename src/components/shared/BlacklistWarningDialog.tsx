import { AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { ShieldBan } from "lucide-react";

interface Props {
  open: boolean;
  onClose: () => void;
  entityName: string;
  reason?: string;
  notes?: string;
  blacklistedAt?: string;
  blacklistedBy?: string;
}

export default function BlacklistWarningDialog({ open, onClose, entityName, reason, notes, blacklistedAt, blacklistedBy }: Props) {
  return (
    <AlertDialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2 text-destructive">
            <ShieldBan className="h-5 w-5" /> ⚠️ Blacklisted Profile
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2">
              <p className="font-medium text-foreground">{entityName} is blacklisted.</p>
              {reason && <p><span className="font-medium">Reason:</span> {reason}</p>}
              {notes && <p><span className="font-medium">Notes:</span> {notes}</p>}
              {blacklistedBy && <p><span className="font-medium">By:</span> {blacklistedBy}</p>}
              {blacklistedAt && <p><span className="font-medium">Date:</span> {new Date(blacklistedAt).toLocaleDateString()}</p>}
              <p className="text-destructive font-medium mt-2">This profile is excluded from matching and sharing.</p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction onClick={onClose}>Understood</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
