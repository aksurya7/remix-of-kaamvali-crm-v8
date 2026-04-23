import { ReactNode, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Pencil } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import ChangeReasonDialog from "@/components/ChangeReasonDialog";

interface Props {
  title: string;
  description?: string;
  table: "maids" | "clients";
  recordId: string;
  /** Initial values for the fields being edited in this section */
  initialValues: Record<string, any>;
  /** Render the form body — receives values + onChange */
  children: (
    values: Record<string, any>,
    onChange: (patch: Record<string, any>) => void
  ) => ReactNode;
  onSaved?: (newValues: Record<string, any>) => void;
  triggerLabel?: string;
}

export default function SectionEditDialog({
  title,
  description,
  table,
  recordId,
  initialValues,
  children,
  onSaved,
  triggerLabel = "Edit",
}: Props) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Record<string, any>>({ ...initialValues });
  const [showReason, setShowReason] = useState(false);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const onChange = (patch: Record<string, any>) => {
    setValues((prev) => ({ ...prev, ...patch }));
  };

  const getChanges = () => {
    const changes: { field: string; old: string; new: string }[] = [];
    Object.keys(values).forEach((k) => {
      const oldV = initialValues[k];
      const newV = values[k];
      if (String(oldV ?? "") !== String(newV ?? "")) {
        changes.push({ field: k, old: String(oldV ?? ""), new: String(newV ?? "") });
      }
    });
    return changes;
  };

  const handleSave = () => {
    if (getChanges().length === 0) {
      toast({ title: "No changes detected" });
      return;
    }
    setShowReason(true);
  };

  const confirmSave = async (reason: string) => {
    setSaving(true);
    const changes = getChanges();
    const updatePayload: Record<string, any> = {};
    changes.forEach((c) => {
      updatePayload[c.field] = values[c.field];
    });

    const { error } = await (supabase.from as any)(table)
      .update(updatePayload)
      .eq("id", recordId);

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
      setSaving(false);
      return;
    }

    // Log changes
    for (const c of changes) {
      await supabase.from("change_logs").insert({
        entity_id: recordId,
        entity_type: table === "maids" ? "maid" : "client",
        field_name: c.field,
        old_value: c.old,
        new_value: c.new,
        reason,
      });
    }

    toast({ title: "Saved", description: `${changes.length} field(s) updated.` });
    setSaving(false);
    setShowReason(false);
    setOpen(false);
    onSaved?.(values);
  };

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="h-7 gap-1 text-xs"
        onClick={() => {
          setValues({ ...initialValues });
          setOpen(true);
        }}
      >
        <Pencil className="h-3 w-3" />
        {triggerLabel}
      </Button>

      <Dialog open={open && !showReason} onOpenChange={(o) => !o && setOpen(false)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>
          <div className="py-2">{children(values, onChange)}</div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ChangeReasonDialog
        open={showReason}
        onClose={() => setShowReason(false)}
        onConfirm={confirmSave}
      />
    </>
  );
}
