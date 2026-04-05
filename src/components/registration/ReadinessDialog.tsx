import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Camera, CreditCard, CheckCircle2 } from "lucide-react";

interface ReadinessDialogProps {
  open: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ReadinessDialog({ open, onConfirm, onCancel }: ReadinessDialogProps) {
  return (
    <AlertDialog open={open}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2 text-lg">
            <CheckCircle2 className="h-5 w-5 text-secondary" />
            Before We Start
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3 pt-2">
              <p className="text-sm text-muted-foreground">
                Please make sure the caller has the following documents ready:
              </p>
              <ul className="space-y-2">
                <li className="flex items-center gap-3 rounded-lg border border-border bg-muted/50 p-3">
                  <Camera className="h-5 w-5 shrink-0 text-primary" />
                  <span className="text-sm font-medium text-foreground">Photo of the maid</span>
                </li>
                <li className="flex items-center gap-3 rounded-lg border border-border bg-muted/50 p-3">
                  <CreditCard className="h-5 w-5 shrink-0 text-primary" />
                  <span className="text-sm font-medium text-foreground">Aadhaar Card — Front side</span>
                </li>
                <li className="flex items-center gap-3 rounded-lg border border-border bg-muted/50 p-3">
                  <CreditCard className="h-5 w-5 shrink-0 text-primary" />
                  <span className="text-sm font-medium text-foreground">Aadhaar Card — Back side</span>
                </li>
              </ul>
              <p className="text-xs text-muted-foreground italic">
                Having these ready will speed up the registration process.
              </p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onCancel}>Not Ready, Go Back</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>Yes, Documents Ready</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
