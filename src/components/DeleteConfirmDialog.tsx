import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AlertTriangle } from "lucide-react";

interface DeleteConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  entityName: string;
  entityType: string;
  isPermanent?: boolean;
}

export default function DeleteConfirmDialog({ open, onClose, onConfirm, entityName, entityType, isPermanent = false }: DeleteConfirmDialogProps) {
  const [step, setStep] = useState(1);
  const [typed, setTyped] = useState("");

  const handleClose = () => {
    setStep(1);
    setTyped("");
    onClose();
  };

  const handleStep1Confirm = () => setStep(2);

  const handleFinalConfirm = () => {
    if (typed === "DELETE") {
      onConfirm();
      handleClose();
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            {step === 1 ? "Confirm Delete" : "Type DELETE to confirm"}
          </DialogTitle>
        </DialogHeader>

        {step === 1 ? (
          <>
            <DialogDescription className="text-sm">
              Are you sure you want to delete <strong>{entityName}</strong> ({entityType})?
              {isPermanent
                ? " This action is permanent and cannot be undone."
                : " The record will be moved to trash and can be restored within 30 days."}
            </DialogDescription>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={handleClose}>Cancel</Button>
              <Button variant="destructive" onClick={handleStep1Confirm}>Yes, Delete</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogDescription className="text-sm">
              Type <strong>DELETE</strong> below to confirm deletion of <strong>{entityName}</strong>.
            </DialogDescription>
            <Input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder="Type DELETE here"
              className="font-mono"
              autoFocus
            />
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={handleClose}>Cancel</Button>
              <Button variant="destructive" disabled={typed !== "DELETE"} onClick={handleFinalConfirm}>
                Confirm Delete
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
