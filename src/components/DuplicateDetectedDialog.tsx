import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Eye, X } from "lucide-react";

interface Props {
  open: boolean;
  onClose: () => void;
  entityType: "maid" | "client";
  entityName: string;
  entityId: string;
  onView: () => void;
  onContinue?: () => void;
}

export default function DuplicateDetectedDialog({ open, onClose, entityType, entityName, entityId, onView, onContinue }: Props) {
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" /> Duplicate Found
          </DialogTitle>
          <DialogDescription>
            A {entityType} with matching details already exists: <strong>{entityName}</strong>
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2 mt-2">
          <Button onClick={onView} className="w-full">
            <Eye className="mr-1 h-4 w-4" /> View Existing Profile
          </Button>
          {onContinue && (
            <Button variant="outline" onClick={onContinue} className="w-full">
              Continue Anyway
            </Button>
          )}
          <Button variant="ghost" onClick={onClose} className="w-full">
            <X className="mr-1 h-4 w-4" /> Cancel
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
