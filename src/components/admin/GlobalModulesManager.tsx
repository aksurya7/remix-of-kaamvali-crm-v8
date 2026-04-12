import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, X, Eye, EyeOff } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  useReligionsAdmin,
  useCommunitiesAdmin,
  useGendersAdmin,
  useWorkTypesAdmin,
} from "@/hooks/useGlobalData";

function ReligionsManager() {
  const { religions, loading, add, update, remove } = useReligionsAdmin();
  const [newName, setNewName] = useState("");
  const { toast } = useToast();
  const [selectedReligionId, setSelectedReligionId] = useState<string | null>(null);

  const handleAdd = async () => {
    if (!newName.trim()) return;
    const ok = await add(newName.trim());
    if (ok) { setNewName(""); toast({ title: "Religion added" }); }
    else toast({ title: "Failed", description: "May already exist", variant: "destructive" });
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete "${name}" and all its communities?`)) return;
    await remove(id);
    if (selectedReligionId === id) setSelectedReligionId(null);
    toast({ title: "Religion deleted" });
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Religions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2">
            <Input placeholder="New religion..." value={newName} onChange={(e) => setNewName(e.target.value)} className="flex-1" onKeyDown={(e) => e.key === "Enter" && handleAdd()} />
            <Button size="sm" onClick={handleAdd}><Plus className="mr-1 h-3 w-3" /> Add</Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {religions.map((r) => (
              <Badge
                key={r.id}
                variant={r.is_active ? (selectedReligionId === r.id ? "default" : "outline") : "secondary"}
                className="gap-1 text-xs cursor-pointer"
                onClick={() => setSelectedReligionId(selectedReligionId === r.id ? null : r.id)}
              >
                🙏 {r.name}
                <button onClick={(e) => { e.stopPropagation(); update(r.id, { is_active: !r.is_active }); }} className="ml-1">
                  {r.is_active ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                </button>
                <X className="h-3 w-3 cursor-pointer" onClick={(e) => { e.stopPropagation(); handleDelete(r.id, r.name); }} />
              </Badge>
            ))}
          </div>
          {loading && <p className="text-xs text-muted-foreground">Loading...</p>}
        </CardContent>
      </Card>

      {selectedReligionId && (
        <CommunitiesForReligion religionId={selectedReligionId} religionName={religions.find(r => r.id === selectedReligionId)?.name || ""} />
      )}
    </div>
  );
}

function CommunitiesForReligion({ religionId, religionName }: { religionId: string; religionName: string }) {
  const { communities, loading, add, update, remove } = useCommunitiesAdmin(religionId);
  const [newName, setNewName] = useState("");
  const { toast } = useToast();

  const handleAdd = async () => {
    if (!newName.trim()) return;
    const ok = await add(newName.trim(), religionId);
    if (ok) { setNewName(""); toast({ title: "Community added" }); }
    else toast({ title: "Failed", description: "May already exist", variant: "destructive" });
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Communities under {religionName}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex gap-2">
          <Input placeholder="New community..." value={newName} onChange={(e) => setNewName(e.target.value)} className="flex-1" onKeyDown={(e) => e.key === "Enter" && handleAdd()} />
          <Button size="sm" onClick={handleAdd}><Plus className="mr-1 h-3 w-3" /> Add</Button>
        </div>
        <div className="flex flex-wrap gap-2">
          {communities.map((c) => (
            <Badge key={c.id} variant={c.is_active ? "outline" : "secondary"} className="gap-1 text-xs">
              {c.name}
              <button onClick={() => update(c.id, { is_active: !c.is_active })} className="ml-1">
                {c.is_active ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
              </button>
              <X className="h-3 w-3 cursor-pointer" onClick={() => remove(c.id)} />
            </Badge>
          ))}
        </div>
        {loading && <p className="text-xs text-muted-foreground">Loading...</p>}
        {!loading && communities.length === 0 && <p className="text-xs text-muted-foreground">No communities yet</p>}
      </CardContent>
    </Card>
  );
}

function GendersManager() {
  const { genders, loading, add, update, remove } = useGendersAdmin();
  const [newName, setNewName] = useState("");
  const { toast } = useToast();

  const handleAdd = async () => {
    if (!newName.trim()) return;
    const ok = await add(newName.trim());
    if (ok) { setNewName(""); toast({ title: "Gender added" }); }
    else toast({ title: "Failed", description: "May already exist", variant: "destructive" });
  };

  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-sm">Genders</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <div className="flex gap-2">
          <Input placeholder="New gender..." value={newName} onChange={(e) => setNewName(e.target.value)} className="flex-1" onKeyDown={(e) => e.key === "Enter" && handleAdd()} />
          <Button size="sm" onClick={handleAdd}><Plus className="mr-1 h-3 w-3" /> Add</Button>
        </div>
        <div className="flex flex-wrap gap-2">
          {genders.map((g) => (
            <Badge key={g.id} variant={g.is_active ? "outline" : "secondary"} className="gap-1 text-xs">
              👤 {g.name}
              <button onClick={() => update(g.id, { is_active: !g.is_active })} className="ml-1">
                {g.is_active ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
              </button>
              <X className="h-3 w-3 cursor-pointer" onClick={() => remove(g.id)} />
            </Badge>
          ))}
        </div>
        {loading && <p className="text-xs text-muted-foreground">Loading...</p>}
      </CardContent>
    </Card>
  );
}

function WorkTypesManager() {
  const { workTypes, loading, add, update, remove } = useWorkTypesAdmin();
  const [newName, setNewName] = useState("");
  const [newKey, setNewKey] = useState("");
  const { toast } = useToast();

  const handleAdd = async () => {
    if (!newName.trim() || !newKey.trim()) return;
    const ok = await add(newName.trim(), newKey.trim().toLowerCase().replace(/\s+/g, "_"));
    if (ok) { setNewName(""); setNewKey(""); toast({ title: "Work type added" }); }
    else toast({ title: "Failed", description: "May already exist", variant: "destructive" });
  };

  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-sm">Work Types</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <div className="flex gap-2">
          <Input placeholder="Display name (e.g. Part Time)" value={newName} onChange={(e) => setNewName(e.target.value)} className="flex-1" />
          <Input placeholder="Key (e.g. part_time)" value={newKey} onChange={(e) => setNewKey(e.target.value)} className="w-40" onKeyDown={(e) => e.key === "Enter" && handleAdd()} />
          <Button size="sm" onClick={handleAdd}><Plus className="mr-1 h-3 w-3" /> Add</Button>
        </div>
        <div className="flex flex-wrap gap-2">
          {workTypes.map((wt) => (
            <Badge key={wt.id} variant={wt.is_active ? "outline" : "secondary"} className="gap-1 text-xs">
              ⏰ {wt.name} <span className="text-muted-foreground">({wt.key})</span>
              <button onClick={() => update(wt.id, { is_active: !wt.is_active })} className="ml-1">
                {wt.is_active ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
              </button>
              <X className="h-3 w-3 cursor-pointer" onClick={() => remove(wt.id)} />
            </Badge>
          ))}
        </div>
        {loading && <p className="text-xs text-muted-foreground">Loading...</p>}
      </CardContent>
    </Card>
  );
}

export default function GlobalModulesManager() {
  return (
    <Tabs defaultValue="religions">
      <TabsList className="mb-4 flex-wrap">
        <TabsTrigger value="religions">🙏 Religions & Communities</TabsTrigger>
        <TabsTrigger value="genders">👤 Genders</TabsTrigger>
        <TabsTrigger value="work_types">⏰ Work Types</TabsTrigger>
      </TabsList>

      <TabsContent value="religions">
        <ReligionsManager />
      </TabsContent>

      <TabsContent value="genders">
        <GendersManager />
      </TabsContent>

      <TabsContent value="work_types">
        <WorkTypesManager />
      </TabsContent>
    </Tabs>
  );
}
