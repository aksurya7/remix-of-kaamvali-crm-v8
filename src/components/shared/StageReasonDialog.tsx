import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";

interface Props {
  open: boolean;
  type: "lost" | "hold";
  onClose: () => void;
  onConfirm: (reasons: string[], otherText: string) => void;
}

export default function StageReasonDialog({ open, type, onClose, onConfirm }: Props) {
  const [dbReasons, setDbReasons] = useState<{ id: string; name: string }[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [otherText, setOtherText] = useState("");

  useEffect(() => {
    if (!open) return;
    setSelected([]);
    setOtherText("");
    const table = type === "lost" ? "lost_reasons" : "hold_reasons";
    supabase.from(table).select("id, name").eq("is_active", true).order("sort_order").then(({ data }) => {
      if (data) setDbReasons(data);
    });
  }, [open, type]);

  const toggle = (name: string) => {
    setSelected((prev) => prev.includes(name) ? prev.filter((r) => r !== name) : [...prev, name]);
  };

  const hasInput = selected.length > 0 || otherText.trim().length > 0;

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{type === "lost" ? "Reason for Lost" : "Reason for On Hold"}</DialogTitle>
          <DialogDescription>Select one or more reasons for this status change.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {dbReasons.map((r) => (
            <label key={r.id} className="flex items-center gap-2 text-sm cursor-pointer">
              <Checkbox checked={selected.includes(r.name)} onCheckedChange={() => toggle(r.name)} />
              {r.name}
            </label>
          ))}
          <div className="space-y-1.5 pt-2 border-t">
            <Label className="text-xs">Other (specify)</Label>
            <Textarea placeholder="Any additional reason..." value={otherText} onChange={(e) => setOtherText(e.target.value)} rows={2} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={!hasInput} onClick={() => onConfirm(selected, otherText.trim())}>Confirm</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
