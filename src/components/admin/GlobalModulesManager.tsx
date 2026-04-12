import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Plus, X, Eye, EyeOff, ChevronRight, ChevronDown } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  useReligionsAdmin,
  useCommunitiesAdmin,
  useGendersAdmin,
  useWorkTypesAdmin,
  useCuisinesAdmin,
  useDishesAdmin,
} from "@/hooks/useGlobalData";

// ── Generic nested child manager ──────────────────────
function NestedChildManager({
  parentId,
  parentName,
  childLabel,
  useAdminHook,
}: {
  parentId: string;
  parentName: string;
  childLabel: string;
  useAdminHook: (parentId: string) => {
    [key: string]: any;
    loading: boolean;
    add: (...args: any[]) => Promise<boolean>;
    update: (id: string, updates: any) => Promise<boolean>;
    remove: (id: string) => Promise<boolean>;
  };
}) {
  const hook = useAdminHook(parentId);
  const items = hook.communities || hook.dishes || [];
  const [newName, setNewName] = useState("");
  const { toast } = useToast();

  const handleAdd = async () => {
    if (!newName.trim()) return;
    const ok = await hook.add(newName.trim(), parentId);
    if (ok) { setNewName(""); toast({ title: `${childLabel} added` }); }
    else toast({ title: "Failed", description: "May already exist", variant: "destructive" });
  };

  return (
    <div className="ml-4 mt-2 border-l-2 border-muted pl-4 space-y-2">
      <p className="text-xs font-medium text-muted-foreground">{childLabel}s under {parentName}</p>
      <div className="flex gap-2">
        <Input placeholder={`New ${childLabel.toLowerCase()}...`} value={newName} onChange={(e) => setNewName(e.target.value)} className="flex-1 h-8 text-xs" onKeyDown={(e) => e.key === "Enter" && handleAdd()} />
        <Button size="sm" variant="outline" className="h-8" onClick={handleAdd}><Plus className="h-3 w-3" /></Button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {items.map((c: any) => (
          <Badge key={c.id} variant={c.is_active ? "outline" : "secondary"} className="gap-1 text-xs">
            {c.name}
            <button onClick={() => hook.update(c.id, { is_active: !c.is_active })} className="ml-0.5">
              {c.is_active ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
            </button>
            <X className="h-3 w-3 cursor-pointer" onClick={() => hook.remove(c.id)} />
          </Badge>
        ))}
        {!hook.loading && items.length === 0 && <p className="text-xs text-muted-foreground">No {childLabel.toLowerCase()}s yet</p>}
      </div>
    </div>
  );
}

// ── Generic parent-child manager ──────────────────────
function ParentChildManager({
  title,
  emoji,
  parentLabel,
  childLabel,
  parents,
  loading,
  onAdd,
  onUpdate,
  onRemove,
  useChildAdminHook,
}: {
  title: string;
  emoji: string;
  parentLabel: string;
  childLabel: string;
  parents: any[];
  loading: boolean;
  onAdd: (name: string) => Promise<boolean>;
  onUpdate: (id: string, updates: any) => Promise<boolean>;
  onRemove: (id: string) => Promise<boolean>;
  useChildAdminHook: (parentId: string) => any;
}) {
  const [newName, setNewName] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { toast } = useToast();

  const handleAdd = async () => {
    if (!newName.trim()) return;
    const ok = await onAdd(newName.trim());
    if (ok) { setNewName(""); toast({ title: `${parentLabel} added` }); }
    else toast({ title: "Failed", description: "May already exist", variant: "destructive" });
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">{emoji} {title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex gap-2">
          <Input placeholder={`New ${parentLabel.toLowerCase()}...`} value={newName} onChange={(e) => setNewName(e.target.value)} className="flex-1" onKeyDown={(e) => e.key === "Enter" && handleAdd()} />
          <Button size="sm" onClick={handleAdd}><Plus className="mr-1 h-3 w-3" /> Add</Button>
        </div>
        <div className="space-y-1">
          {parents.map((p) => (
            <Collapsible key={p.id} open={expandedId === p.id} onOpenChange={(open) => setExpandedId(open ? p.id : null)}>
              <div className="flex items-center gap-1">
                <CollapsibleTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                    {expandedId === p.id ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                  </Button>
                </CollapsibleTrigger>
                <Badge variant={p.is_active ? "outline" : "secondary"} className="gap-1 text-xs">
                  {emoji} {p.name}
                  <button onClick={() => onUpdate(p.id, { is_active: !p.is_active })} className="ml-0.5">
                    {p.is_active ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                  </button>
                  <X className="h-3 w-3 cursor-pointer" onClick={() => {
                    if (confirm(`Delete "${p.name}" and all its ${childLabel.toLowerCase()}s?`)) {
                      onRemove(p.id);
                      if (expandedId === p.id) setExpandedId(null);
                    }
                  }} />
                </Badge>
              </div>
              <CollapsibleContent>
                <NestedChildManager
                  parentId={p.id}
                  parentName={p.name}
                  childLabel={childLabel}
                  useAdminHook={useChildAdminHook}
                />
              </CollapsibleContent>
            </Collapsible>
          ))}
        </div>
        {loading && <p className="text-xs text-muted-foreground">Loading...</p>}
      </CardContent>
    </Card>
  );
}

// ── Simple flat manager (no children) ─────────────────
function FlatManager({
  title,
  emoji,
  items,
  loading,
  onAdd,
  onUpdate,
  onRemove,
  extraFields,
}: {
  title: string;
  emoji: string;
  items: any[];
  loading: boolean;
  onAdd: (...args: any[]) => Promise<boolean>;
  onUpdate: (id: string, updates: any) => Promise<boolean>;
  onRemove: (id: string) => Promise<boolean>;
  extraFields?: { placeholder: string; key: string }[];
}) {
  const [newName, setNewName] = useState("");
  const [extraValues, setExtraValues] = useState<Record<string, string>>({});
  const { toast } = useToast();

  const handleAdd = async () => {
    if (!newName.trim()) return;
    const args = [newName.trim()];
    if (extraFields) {
      for (const f of extraFields) {
        const val = extraValues[f.key]?.trim();
        if (!val) return;
        args.push(f.key === "key" ? val.toLowerCase().replace(/\s+/g, "_") : val);
      }
    }
    const ok = await onAdd(...args);
    if (ok) {
      setNewName("");
      setExtraValues({});
      toast({ title: `${title} added` });
    } else {
      toast({ title: "Failed", description: "May already exist", variant: "destructive" });
    }
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">{emoji} {title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex gap-2">
          <Input placeholder={`New ${title.toLowerCase()}...`} value={newName} onChange={(e) => setNewName(e.target.value)} className="flex-1" onKeyDown={(e) => !extraFields && e.key === "Enter" && handleAdd()} />
          {extraFields?.map((f) => (
            <Input key={f.key} placeholder={f.placeholder} value={extraValues[f.key] || ""} onChange={(e) => setExtraValues(prev => ({ ...prev, [f.key]: e.target.value }))} className="w-36" onKeyDown={(e) => e.key === "Enter" && handleAdd()} />
          ))}
          <Button size="sm" onClick={handleAdd}><Plus className="mr-1 h-3 w-3" /> Add</Button>
        </div>
        <div className="flex flex-wrap gap-2">
          {items.map((item) => (
            <Badge key={item.id} variant={item.is_active ? "outline" : "secondary"} className="gap-1 text-xs">
              {emoji} {item.name} {item.key && <span className="text-muted-foreground">({item.key})</span>}
              <button onClick={() => onUpdate(item.id, { is_active: !item.is_active })} className="ml-0.5">
                {item.is_active ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
              </button>
              <X className="h-3 w-3 cursor-pointer" onClick={() => onRemove(item.id)} />
            </Badge>
          ))}
        </div>
        {loading && <p className="text-xs text-muted-foreground">Loading...</p>}
      </CardContent>
    </Card>
  );
}

// ── Wrappers using hooks ──────────────────────────────
function ReligionsManager() {
  const { religions, loading, add, update, remove } = useReligionsAdmin();
  return (
    <ParentChildManager
      title="Religions & Communities"
      emoji="🙏"
      parentLabel="Religion"
      childLabel="Community"
      parents={religions}
      loading={loading}
      onAdd={add}
      onUpdate={update}
      onRemove={remove}
      useChildAdminHook={useCommunitiesAdmin}
    />
  );
}

function CuisinesManager() {
  const { cuisines, loading, add, update, remove } = useCuisinesAdmin();
  return (
    <ParentChildManager
      title="Cuisines & Dishes"
      emoji="🍳"
      parentLabel="Cuisine"
      childLabel="Dish"
      parents={cuisines}
      loading={loading}
      onAdd={add}
      onUpdate={update}
      onRemove={remove}
      useChildAdminHook={useDishesAdmin}
    />
  );
}

function GendersManager() {
  const { genders, loading, add, update, remove } = useGendersAdmin();
  return <FlatManager title="Genders" emoji="👤" items={genders} loading={loading} onAdd={add} onUpdate={update} onRemove={remove} />;
}

function WorkTypesManager() {
  const { workTypes, loading, add, update, remove } = useWorkTypesAdmin();
  return <FlatManager title="Work Types" emoji="⏰" items={workTypes} loading={loading} onAdd={add} onUpdate={update} onRemove={remove} extraFields={[{ placeholder: "Key (e.g. part_time)", key: "key" }]} />;
}

export default function GlobalModulesManager() {
  return (
    <Tabs defaultValue="religions">
      <TabsList className="mb-4 flex-wrap">
        <TabsTrigger value="religions">🙏 Religions</TabsTrigger>
        <TabsTrigger value="cuisines">🍳 Cuisines</TabsTrigger>
        <TabsTrigger value="genders">👤 Genders</TabsTrigger>
        <TabsTrigger value="work_types">⏰ Work Types</TabsTrigger>
      </TabsList>

      <TabsContent value="religions"><ReligionsManager /></TabsContent>
      <TabsContent value="cuisines"><CuisinesManager /></TabsContent>
      <TabsContent value="genders"><GendersManager /></TabsContent>
      <TabsContent value="work_types"><WorkTypesManager /></TabsContent>
    </Tabs>
  );
}
