// PHASE 3 — Maid additional contacts (emergency / family numbers)
// Lives on MaidProfile as a Card. List + inline add/edit/delete rows.
// Each save goes through EditReasonDialog so the change is captured in change_logs.

import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Phone, MessageCircle, Pencil, Trash2, Plus, Star, X, Check, AlertTriangle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import EditReasonDialog from "./EditReasonDialog";
import type { FieldChange } from "@/lib/edit/editEngine";

const MAX_CONTACTS = 5;

interface MaidContact {
  id: string;
  maid_id: string;
  relationship: string;
  name: string | null;
  phone: string;
  is_whatsapp: boolean;
  is_primary_backup: boolean;
  notes: string | null;
  sort_order: number;
  created_at: string;
}

interface DraftContact {
  id?: string;
  relationship: string;
  name: string;
  phone: string;
  is_whatsapp: boolean;
  is_primary_backup: boolean;
  notes: string;
}

const emptyDraft = (): DraftContact => ({
  relationship: "",
  name: "",
  phone: "",
  is_whatsapp: true,
  is_primary_backup: false,
  notes: "",
});

interface Props {
  maidId: string;
  maidName: string;
  maidPhone?: string | null;
}

export default function MaidContactsCard({ maidId, maidName, maidPhone }: Props) {
  const { toast } = useToast();
  const [contacts, setContacts] = useState<MaidContact[]>([]);
  const [relationships, setRelationships] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);

  // Inline add/edit state
  const [draft, setDraft] = useState<DraftContact | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dupWarning, setDupWarning] = useState<string>("");

  // Reason dialog state
  const [reasonOpen, setReasonOpen] = useState(false);
  const [reasonChanges, setReasonChanges] = useState<FieldChange[]>([]);
  const [pendingAction, setPendingAction] = useState<null | (() => Promise<void>)>(null);
  const [saving, setSaving] = useState(false);

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<MaidContact | null>(null);

  const load = async () => {
    setLoading(true);
    const [c, r] = await Promise.all([
      (supabase.from as any)("maid_contacts").select("*").eq("maid_id", maidId).order("sort_order").order("created_at"),
      (supabase.from as any)("contact_relationships").select("id,name").eq("is_active", true).order("sort_order"),
    ]);
    setContacts((c.data as MaidContact[]) || []);
    setRelationships((r.data as any[]) || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, [maidId]);

  // Soft duplicate check (warning only)
  const checkDuplicate = async (phone: string, ignoreId?: string) => {
    if (!/^\d{10}$/.test(phone)) { setDupWarning(""); return; }
    const [maidsRes, contactsRes] = await Promise.all([
      (supabase.from as any)("maids").select("id,name").or(`phone.eq.${phone},alt_phone.eq.${phone}`).neq("id", maidId).limit(1),
      (supabase.from as any)("maid_contacts").select("id,maid_id,maids:maid_id(name)").eq("phone", phone).neq("maid_id", maidId).limit(1),
    ]);
    const m = (maidsRes.data || [])[0];
    const cc = (contactsRes.data || [])[0];
    if (m) setDupWarning(`Also linked to maid: ${m.name}`);
    else if (cc) setDupWarning(`Also a family contact of: ${(cc as any).maids?.name || "another maid"}`);
    else setDupWarning("");
  };

  const phoneValid = (p: string) => /^\d{10}$/.test(p);
  const draftValid = draft && draft.relationship && phoneValid(draft.phone);

  const beginAdd = () => {
    if (contacts.length >= MAX_CONTACTS) {
      toast({ title: "Limit reached", description: `Max ${MAX_CONTACTS} additional contacts per maid.`, variant: "destructive" });
      return;
    }
    setEditingId(null);
    setDraft(emptyDraft());
    setDupWarning("");
  };

  const beginEdit = (c: MaidContact) => {
    setEditingId(c.id);
    setDraft({
      id: c.id,
      relationship: c.relationship,
      name: c.name || "",
      phone: c.phone,
      is_whatsapp: c.is_whatsapp,
      is_primary_backup: c.is_primary_backup,
      notes: c.notes || "",
    });
    setDupWarning("");
  };

  const cancelDraft = () => { setDraft(null); setEditingId(null); setDupWarning(""); };

  // Build diff list for the reason dialog
  const buildChanges = (next: DraftContact, prev?: MaidContact): FieldChange[] => {
    const fields: (keyof DraftContact)[] = ["relationship", "name", "phone", "is_whatsapp", "is_primary_backup", "notes"];
    return fields
      .filter((f) => String((prev as any)?.[f] ?? "") !== String((next as any)[f] ?? ""))
      .map((f) => ({ field: f as string, oldValue: (prev as any)?.[f] ?? null, newValue: (next as any)[f] ?? null }));
  };

  const fieldLabelMap: Record<string, string> = {
    relationship: "Relationship", name: "Name", phone: "Phone",
    is_whatsapp: "WhatsApp", is_primary_backup: "Primary Backup", notes: "Notes",
  };

  const logChange = async (entityId: string, action: "added" | "updated" | "removed", changes: FieldChange[], reason: string, note: string) => {
    const summary = action === "added"
      ? `Added contact (${changes.find((c) => c.field === "relationship")?.newValue || ""})`
      : action === "removed"
        ? `Removed contact`
        : `Updated ${changes.map((c) => fieldLabelMap[c.field] || c.field).join(", ")}`;
    await (supabase.from as any)("change_logs").insert({
      entity_type: "maid_contact",
      entity_id: entityId,
      field_name: action === "updated" ? changes.map((c) => c.field).join(",") : action,
      old_value: action === "added" ? null : JSON.stringify(changes.map((c) => ({ [c.field]: c.oldValue }))),
      new_value: action === "removed" ? null : JSON.stringify(changes.map((c) => ({ [c.field]: c.newValue }))),
      reason: note ? `${reason} — ${note}` : reason,
      changed_by: "Admin",
    });
    await (supabase.from as any)("activity_logs").insert({
      action_type: `maid_contact_${action}`,
      description: `${summary} for ${maidName}`,
      related_entity_type: "maid",
      related_entity_id: maidId,
      metadata: { contact_id: entityId, reason, note },
    });
  };

  const handleSave = async () => {
    if (!draft || !draftValid) return;
    const prev = editingId ? contacts.find((c) => c.id === editingId) : undefined;
    const changes = buildChanges(draft, prev);
    if (changes.length === 0) { cancelDraft(); return; }
    setReasonChanges(changes);
    setPendingAction(() => async () => {
      // Actual persist runs from reason dialog confirm
    });
    setReasonOpen(true);
  };

  const onReasonConfirm = async (reason: string, note: string) => {
    if (!draft) return;
    setSaving(true);
    try {
      const prev = editingId ? contacts.find((c) => c.id === editingId) : undefined;
      const payload = {
        maid_id: maidId,
        relationship: draft.relationship,
        name: draft.name || null,
        phone: draft.phone,
        is_whatsapp: draft.is_whatsapp,
        is_primary_backup: draft.is_primary_backup,
        notes: draft.notes || null,
      };
      let savedId = editingId;
      if (editingId) {
        const { error } = await (supabase.from as any)("maid_contacts").update(payload).eq("id", editingId);
        if (error) throw error;
      } else {
        const { data, error } = await (supabase.from as any)("maid_contacts").insert(payload).select("id").single();
        if (error) throw error;
        savedId = (data as any).id;
      }
      if (savedId) {
        await logChange(savedId, editingId ? "updated" : "added", buildChanges(draft, prev), reason, note);
      }
      toast({ title: editingId ? "Contact updated" : "Contact added" });
      setReasonOpen(false);
      cancelDraft();
      await load();
    } catch (e: any) {
      toast({ title: "Save failed", description: e.message || String(e), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (c: MaidContact) => { setDeleteTarget(c); };
  const confirmDelete = () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setReasonChanges([{ field: "relationship", oldValue: `${target.relationship} (${target.phone})`, newValue: null }]);
    setEditingId(target.id);
    setDraft(null);
    setDeleteTarget(null);
    setReasonOpen(true);
    setPendingAction(() => async () => {});
    // Override confirm to delete path
    setTimeout(() => {
      (window as any).__pendingDeleteId = target.id;
      (window as any).__pendingDeleteSummary = target;
    }, 0);
  };

  // Deletion path uses same reason dialog but different confirm handler
  const onReasonConfirmRouter = async (reason: string, note: string) => {
    const pendingDeleteId = (window as any).__pendingDeleteId as string | undefined;
    if (pendingDeleteId && !draft) {
      setSaving(true);
      try {
        const target = (window as any).__pendingDeleteSummary as MaidContact;
        const { error } = await (supabase.from as any)("maid_contacts").delete().eq("id", pendingDeleteId);
        if (error) throw error;
        await logChange(pendingDeleteId, "removed",
          [{ field: "relationship", oldValue: `${target.relationship} (${target.phone})`, newValue: null }],
          reason, note);
        toast({ title: "Contact removed" });
        (window as any).__pendingDeleteId = undefined;
        (window as any).__pendingDeleteSummary = undefined;
        setReasonOpen(false);
        setEditingId(null);
        await load();
      } catch (e: any) {
        toast({ title: "Delete failed", description: e.message || String(e), variant: "destructive" });
      } finally {
        setSaving(false);
      }
      return;
    }
    await onReasonConfirm(reason, note);
  };

  const closeReason = () => {
    if (saving) return;
    setReasonOpen(false);
    (window as any).__pendingDeleteId = undefined;
    (window as any).__pendingDeleteSummary = undefined;
    if (!draft) setEditingId(null);
  };

  return (
    <Card className="lg:col-span-2 xl:col-span-3">
      <CardHeader className="py-3 px-4 flex flex-row items-center justify-between border-b">
        <CardTitle className="text-sm flex items-center gap-2">
          <Phone className="h-4 w-4 text-primary" />
          Contacts & Emergency Numbers
          <span className="text-[10px] font-normal text-muted-foreground">({contacts.length}/{MAX_CONTACTS})</span>
        </CardTitle>
        <Button size="sm" variant="outline" className="h-7 text-xs" onClick={beginAdd} disabled={!!draft || contacts.length >= MAX_CONTACTS}>
          <Plus className="h-3 w-3 mr-1" /> Add contact
        </Button>
      </CardHeader>
      <CardContent className="p-3 space-y-2">
        {/* Primary numbers strip — single source of truth lives in Identity section */}
        <div className="rounded-md border bg-muted/30 px-3 py-2 text-xs flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="text-muted-foreground uppercase text-[10px] tracking-wide">Maid&apos;s own numbers</span>
          <span className="font-medium">{maidPhone || "—"}</span>
          <span className="text-muted-foreground text-[10px]">(edit in Identity section)</span>
        </div>

        {loading ? (
          <div className="text-xs text-muted-foreground py-4 text-center">Loading…</div>
        ) : contacts.length === 0 && !draft ? (
          <div className="text-xs text-muted-foreground py-6 text-center border border-dashed rounded-md">
            No emergency contacts yet. Add a family member or relative we can reach if she is unavailable.
          </div>
        ) : null}

        {/* Existing contacts */}
        <div className="space-y-1.5">
          {contacts.map((c) => editingId === c.id && draft ? (
            <DraftRow key={c.id} {...{ draft, setDraft, relationships, dupWarning, checkDuplicate, draftValid: !!draftValid, onSave: handleSave, onCancel: cancelDraft, saving }} />
          ) : (
            <div key={c.id} className="flex items-center gap-2 rounded-md border px-3 py-2 hover:bg-muted/40 transition-colors">
              <div className="flex-1 min-w-0 flex items-center gap-2 flex-wrap text-sm">
                <Badge variant="secondary" className="text-[10px]">{c.relationship}</Badge>
                {c.is_primary_backup && (
                  <Badge className="text-[10px] bg-amber-500/15 text-amber-600 border-amber-500/30 border" variant="outline">
                    <Star className="h-2.5 w-2.5 mr-0.5 fill-current" /> Call first
                  </Badge>
                )}
                <span className="font-medium truncate">{c.name || "—"}</span>
                <span className="text-muted-foreground font-mono text-xs">{c.phone}</span>
                {c.is_whatsapp && <MessageCircle className="h-3 w-3 text-green-600" />}
                {c.notes && <span className="text-[11px] text-muted-foreground truncate">· {c.notes}</span>}
              </div>
              <div className="flex items-center gap-1">
                <a href={`tel:+91${c.phone}`} className="inline-flex"><Button size="icon" variant="ghost" className="h-7 w-7" title="Call"><Phone className="h-3.5 w-3.5" /></Button></a>
                {c.is_whatsapp && (
                  <a href={`https://wa.me/91${c.phone}`} target="_blank" rel="noreferrer" className="inline-flex">
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-green-600" title="WhatsApp"><MessageCircle className="h-3.5 w-3.5" /></Button>
                  </a>
                )}
                <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => beginEdit(c)} title="Edit"><Pencil className="h-3.5 w-3.5" /></Button>
                <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => handleDelete(c)} title="Remove"><Trash2 className="h-3.5 w-3.5" /></Button>
              </div>
            </div>
          ))}

          {/* New (add) draft row */}
          {draft && !editingId && (
            <DraftRow {...{ draft, setDraft, relationships, dupWarning, checkDuplicate, draftValid: !!draftValid, onSave: handleSave, onCancel: cancelDraft, saving }} />
          )}
        </div>
      </CardContent>

      <EditReasonDialog
        open={reasonOpen}
        changes={reasonChanges}
        fieldLabelMap={fieldLabelMap}
        category="maid"
        saving={saving}
        onCancel={closeReason}
        onConfirm={onReasonConfirmRouter}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this contact?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget && (<>You&apos;re about to remove <b>{deleteTarget.relationship}</b> ({deleteTarget.phone}). You&apos;ll be asked for a reason next.</>)}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>Continue</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

// ---- Inline draft row (used for both add and edit) ----
function DraftRow({
  draft, setDraft, relationships, dupWarning, checkDuplicate, draftValid, onSave, onCancel, saving,
}: {
  draft: DraftContact;
  setDraft: (d: DraftContact) => void;
  relationships: { id: string; name: string }[];
  dupWarning: string;
  checkDuplicate: (phone: string, ignoreId?: string) => Promise<void>;
  draftValid: boolean;
  onSave: () => void;
  onCancel: () => void;
  saving: boolean;
}) {
  return (
    <div className="rounded-md border border-primary/40 bg-primary/5 p-3 space-y-2">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
        <div className="md:col-span-3">
          <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Relationship *</Label>
          <Select value={draft.relationship} onValueChange={(v) => setDraft({ ...draft, relationship: v })}>
            <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select…" /></SelectTrigger>
            <SelectContent>
              {relationships.map((r) => <SelectItem key={r.id} value={r.name}>{r.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="md:col-span-3">
          <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Name</Label>
          <Input className="h-8 text-xs" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="e.g. Sunita Devi" />
        </div>
        <div className="md:col-span-3">
          <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Phone (10 digits) *</Label>
          <Input
            className="h-8 text-xs font-mono"
            value={draft.phone}
            inputMode="numeric"
            maxLength={10}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, "").slice(0, 10);
              setDraft({ ...draft, phone: v });
              if (v.length === 10) checkDuplicate(v);
            }}
            placeholder="98XXXXXXXX"
          />
        </div>
        <div className="md:col-span-3 flex items-end gap-3">
          <div className="flex items-center gap-1.5">
            <Switch checked={draft.is_whatsapp} onCheckedChange={(v) => setDraft({ ...draft, is_whatsapp: v })} id="wa" />
            <Label htmlFor="wa" className="text-[11px]">WhatsApp</Label>
          </div>
          <div className="flex items-center gap-1.5">
            <Switch checked={draft.is_primary_backup} onCheckedChange={(v) => setDraft({ ...draft, is_primary_backup: v })} id="pb" />
            <Label htmlFor="pb" className="text-[11px]">Call first</Label>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
        <div className="md:col-span-9">
          <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Notes</Label>
          <Textarea rows={1} className="text-xs min-h-[2rem]" value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} placeholder="e.g. Speaks Hindi only · Available evenings" />
        </div>
        <div className="md:col-span-3 flex items-end justify-end gap-1">
          <Button size="sm" variant="outline" className="h-8" onClick={onCancel} disabled={saving}><X className="h-3.5 w-3.5 mr-1" /> Cancel</Button>
          <Button size="sm" className="h-8" onClick={onSave} disabled={!draftValid || saving}>
            <Check className="h-3.5 w-3.5 mr-1" /> Save
          </Button>
        </div>
      </div>
      {dupWarning && (
        <div className="text-[11px] text-amber-600 flex items-center gap-1">
          <AlertTriangle className="h-3 w-3" /> {dupWarning} <span className="text-muted-foreground">(allowed — family numbers can repeat)</span>
        </div>
      )}
    </div>
  );
}
