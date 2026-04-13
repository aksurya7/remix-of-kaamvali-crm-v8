import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, Loader2, Search, MapPin, IndianRupee, User } from "lucide-react";
import { logActivity } from "@/lib/activityLogger";

interface Assignment {
  id: string;
  client_id: string;
  maid_id: string;
  service_type: string | null;
  agreed_salary: number;
  start_date: string;
  end_date: string | null;
  status: string;
  notes: string | null;
  created_at: string;
  maid?: { name: string; maid_id: string | null; work_area: string; phone: string; photo_url: string | null };
  client?: { client_name: string; phone: string; location: string };
}

interface Props {
  entityType: "client" | "maid";
  entityId: string;
}

export default function AssignmentManager({ entityType, entityId }: Props) {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedEntity, setSelectedEntity] = useState<any>(null);
  const [salary, setSalary] = useState("");
  const [serviceType, setServiceType] = useState("");
  const { toast } = useToast();

  const fetchAssignments = async () => {
    const { data } = await supabase
      .from("client_maid_assignments")
      .select("*")
      .eq(entityType === "client" ? "client_id" : "maid_id", entityId)
      .order("created_at", { ascending: false });

    if (data && data.length > 0) {
      // Fetch related entity details
      const ids = data.map((a: any) => entityType === "client" ? a.maid_id : a.client_id);
      if (entityType === "client") {
        const { data: maids } = await supabase.from("maids").select("id, name, maid_id, work_area, phone, photo_url").in("id", ids);
        const maidMap = Object.fromEntries((maids || []).map((m) => [m.id, m]));
        setAssignments(data.map((a: any) => ({ ...a, maid: maidMap[a.maid_id] })));
      } else {
        const { data: clients } = await supabase.from("clients").select("id, client_name, phone, location").in("id", ids);
        const clientMap = Object.fromEntries((clients || []).map((c) => [c.id, c]));
        setAssignments(data.map((a: any) => ({ ...a, client: clientMap[a.client_id] })));
      }
    } else {
      setAssignments([]);
    }
    setLoading(false);
  };

  useEffect(() => { fetchAssignments(); }, [entityId]);

  const doSearch = async (q: string) => {
    setSearch(q);
    if (q.length < 2) { setSearchResults([]); return; }
    setSearching(true);
    if (entityType === "client") {
      const { data } = await supabase.from("maids").select("id, name, maid_id, work_area, phone, salary_expectation")
        .is("deleted_at", null)
        .or(`name.ilike.%${q}%,phone.ilike.%${q}%,maid_id.ilike.%${q}%`)
        .limit(10);
      setSearchResults(data || []);
    } else {
      const { data } = await supabase.from("clients").select("id, client_name, phone, location")
        .is("deleted_at", null)
        .or(`client_name.ilike.%${q}%,phone.ilike.%${q}%`)
        .limit(10);
      setSearchResults(data || []);
    }
    setSearching(false);
  };

  const addAssignment = async () => {
    if (!selectedEntity) return;
    const payload: any = {
      client_id: entityType === "client" ? entityId : selectedEntity.id,
      maid_id: entityType === "client" ? selectedEntity.id : entityId,
      agreed_salary: parseInt(salary) || 0,
      service_type: serviceType || null,
      status: "active",
    };

    const { error } = await supabase.from("client_maid_assignments").insert(payload);
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }

    const entityName = entityType === "client" ? selectedEntity.name : selectedEntity.client_name;
    logActivity("maid_edited", `Assigned ${entityName}`, entityType, entityId);
    toast({ title: "Assignment added ✅" });
    setShowAdd(false);
    setSelectedEntity(null);
    setSearch("");
    setSalary("");
    setServiceType("");
    fetchAssignments();
  };

  const updateStatus = async (id: string, status: string) => {
    await supabase.from("client_maid_assignments").update({ status, end_date: status === "ended" ? new Date().toISOString().split("T")[0] : null }).eq("id", id);
    toast({ title: `Status updated to ${status}` });
    fetchAssignments();
  };

  const removeAssignment = async (id: string) => {
    await supabase.from("client_maid_assignments").delete().eq("id", id);
    toast({ title: "Assignment removed" });
    fetchAssignments();
  };

  if (loading) return <div className="flex justify-center py-4"><Loader2 className="h-4 w-4 animate-spin text-primary" /></div>;

  const title = entityType === "client" ? "👥 Assigned Maids" : "📌 Current Assignment";

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-primary">{title}</h3>
        <Button size="sm" variant="outline" onClick={() => setShowAdd(!showAdd)}>
          <Plus className="mr-1 h-3 w-3" /> Assign
        </Button>
      </div>

      {showAdd && (
        <Card className="border-dashed border-primary/40">
          <CardContent className="p-3 space-y-3">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                className="h-9 text-xs pl-8"
                placeholder={entityType === "client" ? "Search maid by name, phone, ID..." : "Search client by name, phone..."}
                value={search}
                onChange={(e) => doSearch(e.target.value)}
              />
            </div>
            {searching && <p className="text-xs text-muted-foreground">Searching...</p>}
            {searchResults.length > 0 && !selectedEntity && (
              <div className="max-h-40 overflow-y-auto space-y-1 border rounded-md p-1">
                {searchResults.map((r) => (
                  <button
                    key={r.id}
                    className="w-full text-left px-2 py-1.5 text-xs rounded hover:bg-muted flex items-center gap-2"
                    onClick={() => { setSelectedEntity(r); setSearchResults([]); }}
                  >
                    <User className="h-3 w-3 text-muted-foreground" />
                    <span className="font-medium">{entityType === "client" ? r.name : r.client_name}</span>
                    <span className="text-muted-foreground">{r.phone}</span>
                    {r.maid_id && <Badge variant="outline" className="text-[9px]">{r.maid_id}</Badge>}
                  </button>
                ))}
              </div>
            )}
            {selectedEntity && (
              <div className="flex items-center gap-2 bg-muted rounded-md p-2">
                <span className="text-xs font-medium">{entityType === "client" ? selectedEntity.name : selectedEntity.client_name}</span>
                <Badge variant="outline" className="text-[9px]">{selectedEntity.phone}</Badge>
                <Button size="sm" variant="ghost" className="h-6 ml-auto" onClick={() => setSelectedEntity(null)}>
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-[10px]">Agreed Salary (₹)</Label>
                <Input type="number" className="h-8 text-xs" value={salary} onChange={(e) => setSalary(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px]">Service</Label>
                <Input className="h-8 text-xs" placeholder="e.g. Cooking" value={serviceType} onChange={(e) => setServiceType(e.target.value)} />
              </div>
            </div>
            <Button size="sm" onClick={addAssignment} disabled={!selectedEntity}>Assign</Button>
          </CardContent>
        </Card>
      )}

      {assignments.filter(a => entityType === "maid" ? a.status === "active" : true).length === 0 && !showAdd && (
        <p className="text-xs text-muted-foreground text-center py-3">No {entityType === "maid" ? "active assignment" : "assignments yet"}.</p>
      )}

      {(entityType === "maid" ? assignments.filter(a => a.status === "active") : assignments).map((a) => {
        const displayName = entityType === "client" ? a.maid?.name : a.client?.client_name;
        const displayId = entityType === "client" ? a.maid?.maid_id : null;
        const displayLocation = entityType === "client" ? a.maid?.work_area : a.client?.location;

        return (
          <Card key={a.id}>
            <CardContent className="p-3">
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium">{displayName || "Unknown"}</span>
                    {displayId && <Badge variant="outline" className="text-[9px] font-mono">{displayId}</Badge>}
                    <Badge variant={a.status === "active" ? "default" : "secondary"} className="text-[9px]">{a.status}</Badge>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                    {displayLocation && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" /> {displayLocation}</span>}
                    {a.agreed_salary > 0 && <span className="flex items-center gap-1"><IndianRupee className="h-3 w-3" /> ₹{a.agreed_salary.toLocaleString()}</span>}
                    {a.service_type && <span>• {a.service_type}</span>}
                    <span>• Since {new Date(a.start_date).toLocaleDateString()}</span>
                  </div>
                </div>
                <div className="flex gap-1 shrink-0">
                  <Select value={a.status} onValueChange={(v) => updateStatus(a.id, v)}>
                    <SelectTrigger className="h-7 w-[90px] text-[10px]"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="ended">Ended</SelectItem>
                      <SelectItem value="replaced">Replaced</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive" onClick={() => removeAssignment(a.id)}>
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
