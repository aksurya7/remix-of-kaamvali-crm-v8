import { useCallback, useRef, useState } from "react";
import DeleteConfirmDialog from "@/components/DeleteConfirmDialog";

interface ConfirmOptions {
  entityName: string;
  entityType: string;
  isPermanent?: boolean;
}

/**
 * Imperative wrapper around DeleteConfirmDialog so any "delete" action
 * across the app gets the unified 2-step (confirm → type DELETE) flow.
 *
 * Usage:
 *   const { confirmDelete, dialog } = useDeleteConfirm();
 *   const onClick = async () => {
 *     if (await confirmDelete({ entityName: "X", entityType: "preset", isPermanent: true })) {
 *       // perform delete
 *     }
 *   };
 *   return (<>...{dialog}</>);
 */
export function useDeleteConfirm() {
  const [open, setOpen] = useState(false);
  const [opts, setOpts] = useState<ConfirmOptions>({ entityName: "", entityType: "" });
  const resolverRef = useRef<((v: boolean) => void) | null>(null);

  const confirmDelete = useCallback((options: ConfirmOptions) => {
    setOpts(options);
    setOpen(true);
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  const handleClose = () => {
    setOpen(false);
    resolverRef.current?.(false);
    resolverRef.current = null;
  };

  const handleConfirm = () => {
    resolverRef.current?.(true);
    resolverRef.current = null;
  };

  const dialog = (
    <DeleteConfirmDialog
      open={open}
      onClose={handleClose}
      onConfirm={handleConfirm}
      entityName={opts.entityName}
      entityType={opts.entityType}
      isPermanent={opts.isPermanent}
    />
  );

  return { confirmDelete, dialog };
}
