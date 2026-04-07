import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { SERVICE_LABELS, SERVICE_ICONS, ServiceType } from "@/types/maid";
import { MUMBAI_AREAS } from "@/data/serviceSkills";
import { Plus, MapPin, IndianRupee, Loader2, Trash2, Edit, Check, X } from "lucide-react";

interface Requirement {
  id: string;
  client_id: string;
  service_type: string;
  location: string;
  budget_min: number;
  budget_max: number;
  hours_needed: string;
  work_type: string;
  status: string;
  assigned_maid_id: string | null;
  notes: string | null;
  created_at: string;
}

interface Props {
  clientId: string;
}

export default function ClientRequirements({ clientId }: Props) {
  const [requirements, setRequirements] = useState<Requirement[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, any>>({});
  const { toast } = useToast();

  const fetchRequirements = async () => {
    const { data } = await supabase
      .from("client_requirements")
      .select("*")
      .eq("client_id", clientId)
      .order("created_at", { ascending: false });
    if (data) setRequirements(data as any[]);
    setLoading(false);
  };

  useEffect(() => { fetchRequirements(); }, [clientId]);

  const u = (k: string, v: any) => setForm((p) => ({ ...p, [k]: v }));

  const saveRequirement = async () => {
    const payload = {
      client_id: clientId,
      service_type: form.service_type || "house_maid",
      location: form.location || "",
      budget_min: parseInt(form.budget_min) || 0,
      budget_max: parseInt(form.budget_max) || 0,
      hours_needed: form.hours_needed || "8",
      work_type: form.work_type || "full_time",
      status: form.status || "open",
      notes: form.notes || null,
    };

    if (editId) {
      const { error } = await supabase.from("client_requirements").update(payload).eq("id", editId);
      if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
      toast({ title: "Requirement Updated ✅" });
    } else {
      const { error } = await supabase.from("client_requirements").insert(payload);
      if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
      toast({ title: "Requirement Added ✅" });
    }
    setForm({});
    setShowAdd(false);
    setEditId(null);
    fetchRequirements();
  };

  const deleteRequirement = async (id: string) => {
    await supabase.from("client_requirements").delete().eq("id", id);
    toast({ title: "Requirement Removed" });
    fetchRequirements();
  };

  const startEdit = (req: Requirement) => {
    setForm({
      service_type: req.service_type,
      location: req.location,
      budget_min: req.budget_min.toString(),
      budget_max: req.budget_max.toString(),
      hours_needed: req.hours_needed,
      work_type: req.work_type,
      status: req.status,
      notes: req.notes || "",
    });
    setEditId(req.id);
    setShowAdd(true);
  };

  const statusColor = (s: string) => {
    switch (s) {
      case "won": return "bg-green-100 text-green-700";
      case "lost": return "bg-red-100 text-red-700";
      case "in_progress": return "bg-yellow-100 text-yellow-700";
      default: return "bg-blue-100 text-blue-700";
    }
  };

  if (loading) return <div className="flex justify-center py-4"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-foreground">Requirements ({requirements.length})</p>
        <Button size="sm" variant="outline" onClick={() => { setShowAdd(true); setEditId(null); setForm({}); }}>
          <Plus className="mr-1 h-3 w-3" /> Add
        </Button>
      </div>

      {showAdd && (
        <Card className="border-dashed border-primary/50">
          <CardContent className="p-4 space-y-3">
            <p className="text-xs font-semibold text-primary">{editId ? "Edit Requirement" : "New Requirement"}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">Service Type</Label>
                <Select value={form.service_type || ""} onValueChange={(v) => u("service_type", v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    {(Object.keys(SERVICE_LABELS) as ServiceType[]).map((s) => (
                      <SelectItem key={s} value={s}>{SERVICE_ICONS[s]} {SERVICE_LABELS[s]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Location</Label>
                <Select value={form.location || ""} onValueChange={(v) => u("location", v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>{MUMBAI_AREAS.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Budget Min (₹)</Label>
                <Input type="number" className="h-8 text-xs" value={form.budget_min || ""} onChange={(e) => u("budget_min", e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Budget Max (₹)</Label>
                <Input type="number" className="h-8 text-xs" value={form.budget_max || ""} onChange={(e) => u("budget_max", e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Hours</Label>
                <Select value={form.hours_needed || ""} onValueChange={(v) => u("hours_needed", v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Hours" /></SelectTrigger>
                  <SelectContent>
                    {["1","2","3","4","5","6","8","10","12","24"].map((h) => (
                      <SelectItem key={h} value={h}>{h === "24" ? "24h Live-in" : `${h}h`}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Status</Label>
                <Select value={form.status || "open"} onValueChange={(v) => u("status", v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="open">Open</SelectItem>
                    <SelectItem value="in_progress">In Progress</SelectItem>
                    <SelectItem value="won">Won</SelectItem>
                    <SelectItem value="lost">Lost</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs">Notes</Label>
                <Textarea className="text-xs" rows={2} value={form.notes || ""} onChange={(e) => u("notes", e.target.value)} />
              </div>
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={saveRequirement}><Check className="mr-1 h-3 w-3" /> {editId ? "Update" : "Save"}</Button>
              <Button size="sm" variant="ghost" onClick={() => { setShowAdd(false); setEditId(null); setForm({}); }}><X className="mr-1 h-3 w-3" /> Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {requirements.length === 0 && !showAdd && (
        <p className="text-xs text-muted-foreground text-center py-4">No requirements added yet</p>
      )}

      {requirements.map((req) => (
        <Card key={req.id}>
          <CardContent className="p-3">
            <div className="flex items-start justify-between">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-medium">{SERVICE_ICONS[req.service_type as ServiceType]} {SERVICE_LABELS[req.service_type as ServiceType] || req.service_type}</span>
                  <Badge className={`text-[10px] ${statusColor(req.status)}`}>{req.status}</Badge>
                </div>
                <div className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground">
                  {req.location && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" /> {req.location}</span>}
                  <span className="flex items-center gap-1"><IndianRupee className="h-3 w-3" /> {req.budget_min/1000}-{req.budget_max/1000}K</span>
                  <span>{req.hours_needed}h</span>
                </div>
                {req.notes && <p className="mt-1 text-[10px] text-muted-foreground">{req.notes}</p>}
              </div>
              <div className="flex gap-1 shrink-0">
                <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => startEdit(req)}>
                  <Edit className="h-3 w-3" />
                </Button>
                <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive" onClick={() => deleteRequirement(req.id)}>
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
