import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Plus, X, Eye, EyeOff, ChevronRight, ChevronDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const ICON_OPTIONS = ["🏠","🧹","🍳","👨‍🍳","👶","👴","🏥","🤱","🚗","🧺","🛒","🐕","🌱","🔧","💆","📚","🧴","🚿","💼","🛏️"];

function inferIconFromLabel(label: string): string {
  const l = label.toLowerCase();
  if (/(cook|chef|maharaj|kitchen)/.test(l)) return "🍳";
  if (/(driver|car|chauffeur)/.test(l)) return "🚗";
  if (/(baby|nanny|infant|child)/.test(l)) return "👶";
  if (/(patient|nurse|medical|hospital)/.test(l)) return "🏥";
  if (/(elder|senior|old)/.test(l)) return "👴";
  if (/(japa|new ?born|postnatal)/.test(l)) return "🤱";
  if (/(housekeep|clean|sweep|mop)/.test(l)) return "🧹";
  if (/(maid|house)/.test(l)) return "🏠";
  if (/(pet|dog|cat)/.test(l)) return "🐕";
  if (/(garden|plant)/.test(l)) return "🌱";
  if (/(massage|spa)/.test(l)) return "💆";
  if (/(tutor|teach|study)/.test(l)) return "📚";
  return "🔧";
}

function slugifyKey(label: string): string {
  return label.toLowerCase().trim().replace(/[^a-z0-9\s_]/g, "").replace(/\s+/g, "_");
}
import { useToast } from "@/hooks/use-toast";
import { useDeleteConfirm } from "@/hooks/useDeleteConfirm";
import {
  useReligionsAdmin,
  useCommunitiesAdmin,
  useGendersAdmin,
  useWorkTypesAdmin,
  useCuisinesAdmin,
  useDishesAdmin,
  useServiceCategoriesAdmin,
} from "@/hooks/useGlobalData";
import { useSkillsAdmin } from "@/hooks/useSkills";

// ── Generic badge list with add/toggle/remove ─────────
function ItemBadgeList({
  items,
  loading,
  label,
  placeholder,
  onAdd,
  onUpdate,
  onRemove,
  emoji,
}: {
  items: any[];
  loading: boolean;
  label: string;
  placeholder: string;
  onAdd: (name: string) => Promise<boolean>;
  onUpdate: (id: string, updates: any) => Promise<boolean>;
  onRemove: (id: string) => Promise<boolean>;
  emoji?: string;
}) {
  const [newName, setNewName] = useState("");
  const { toast } = useToast();
  const { confirmDelete, dialog: deleteDialog } = useDeleteConfirm();

  const handleAdd = async () => {
    if (!newName.trim()) return;
    const ok = await onAdd(newName.trim());
    if (ok) { setNewName(""); toast({ title: `${label} added` }); }
    else toast({ title: "Failed", description: "May already exist", variant: "destructive" });
  };

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Input placeholder={placeholder} value={newName} onChange={(e) => setNewName(e.target.value)} className="flex-1 h-8 text-xs" onKeyDown={(e) => e.key === "Enter" && handleAdd()} />
        <Button size="sm" variant="outline" className="h-8" onClick={handleAdd}><Plus className="h-3 w-3" /></Button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {items.map((item) => (
          <Badge key={item.id} variant={item.is_active ? "outline" : "secondary"} className="gap-1 text-xs">
            {emoji && <span>{emoji}</span>}{item.name}
            <button onClick={async () => {
              const ok = await onUpdate(item.id, { is_active: !item.is_active });
              if (ok) toast({ title: item.is_active ? `${item.name} deactivated` : `${item.name} activated` });
              else toast({ title: "Something went wrong", variant: "destructive" });
            }} className="ml-0.5">
              {item.is_active ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
            </button>
            <X className="h-3 w-3 cursor-pointer" onClick={async () => {
              if (!(await confirmDelete({ entityName: item.name, entityType: label.toLowerCase(), isPermanent: true }))) return;
              const ok = await onRemove(item.id);
              if (ok) toast({ title: `${item.name} removed` });
              else toast({ title: "Something went wrong", variant: "destructive" });
            }} />
          </Badge>
        ))}
        {!loading && items.length === 0 && <p className="text-xs text-muted-foreground">No {label.toLowerCase()}s yet</p>}
      </div>
      {deleteDialog}
    </div>
  );
}

// ── Nested child manager (cuisines→dishes, etc) ───────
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

  return (
    <div className="ml-4 mt-2 border-l-2 border-muted pl-4">
      <p className="text-xs font-medium text-muted-foreground mb-1">{childLabel}s under {parentName}</p>
      <ItemBadgeList
        items={items}
        loading={hook.loading}
        label={childLabel}
        placeholder={`New ${childLabel.toLowerCase()}...`}
        onAdd={(name) => hook.add(name, parentId)}
        onUpdate={hook.update}
        onRemove={hook.remove}
      />
    </div>
  );
}

// ── Collapsible parent-child manager ──────────────────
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
  const { confirmDelete, dialog: deleteDialog } = useDeleteConfirm();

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
                  <X className="h-3 w-3 cursor-pointer" onClick={async () => {
                    if (await confirmDelete({ entityName: p.name, entityType: `${parentLabel.toLowerCase()} (and all ${childLabel.toLowerCase()}s)`, isPermanent: true })) {
                      onRemove(p.id);
                      if (expandedId === p.id) setExpandedId(null);
                    }
                  }} />
                </Badge>
              </div>
              <CollapsibleContent>
                <NestedChildManager parentId={p.id} parentName={p.name} childLabel={childLabel} useAdminHook={useChildAdminHook} />
              </CollapsibleContent>
            </Collapsible>
          ))}
        </div>
        {loading && <p className="text-xs text-muted-foreground">Loading...</p>}
      </CardContent>
      {deleteDialog}
    </Card>
  );
}

// ── Skills panel for a service ────────────────────────
function ServiceSkillsPanel({ serviceKey }: { serviceKey: string }) {
  const { skills, loading, addSkill, updateSkill, deleteSkill } = useSkillsAdmin();
  const serviceSkills = skills.filter(s => s.service_type === serviceKey);

  return (
    <div>
      <p className="text-xs font-semibold text-muted-foreground mb-1">🎯 Skills</p>
      <ItemBadgeList
        items={serviceSkills}
        loading={loading}
        label="Skill"
        placeholder="New skill..."
        onAdd={async (name) => addSkill(name, serviceKey)}
        onUpdate={updateSkill}
        onRemove={deleteSkill}
      />
    </div>
  );
}

// ── Cuisines panel for cook service ───────────────────
function ServiceCuisinesPanel({ serviceKey }: { serviceKey: string }) {
  const { cuisines, loading, add, update, remove } = useCuisinesAdmin(serviceKey);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const { toast } = useToast();
  const { confirmDelete, dialog: deleteDialog } = useDeleteConfirm();

  const handleAdd = async () => {
    if (!newName.trim()) return;
    const ok = await add(newName.trim());
    if (ok) { setNewName(""); toast({ title: "Cuisine added" }); }
    else toast({ title: "Failed", variant: "destructive" });
  };

  return (
    <div>
      <p className="text-xs font-semibold text-muted-foreground mb-1">🍳 Cuisines & Dishes</p>
      <div className="flex gap-2 mb-2">
        <Input placeholder="New cuisine..." value={newName} onChange={(e) => setNewName(e.target.value)} className="flex-1 h-8 text-xs" onKeyDown={(e) => e.key === "Enter" && handleAdd()} />
        <Button size="sm" variant="outline" className="h-8" onClick={handleAdd}><Plus className="h-3 w-3" /></Button>
      </div>
      <div className="space-y-1">
        {cuisines.map((c) => (
          <Collapsible key={c.id} open={expandedId === c.id} onOpenChange={(open) => setExpandedId(open ? c.id : null)}>
            <div className="flex items-center gap-1">
              <CollapsibleTrigger asChild>
                <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
                  {expandedId === c.id ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                </Button>
              </CollapsibleTrigger>
              <Badge variant={c.is_active ? "outline" : "secondary"} className="gap-1 text-xs">
                🍳 {c.name}
                <button onClick={() => update(c.id, { is_active: !c.is_active })} className="ml-0.5">
                  {c.is_active ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                </button>
                <X className="h-3 w-3 cursor-pointer" onClick={async () => {
                  if (await confirmDelete({ entityName: c.name, entityType: "cuisine (and all dishes)", isPermanent: true })) remove(c.id);
                }} />
              </Badge>
            </div>
            <CollapsibleContent>
              <NestedChildManager parentId={c.id} parentName={c.name} childLabel="Dish" useAdminHook={useDishesAdmin} />
            </CollapsibleContent>
          </Collapsible>
        ))}
        {!loading && cuisines.length === 0 && <p className="text-xs text-muted-foreground">No cuisines yet</p>}
      </div>
      {deleteDialog}
    </div>
  );
}

// ── Service detail panel (shows skills + context fields) ─
function ServiceDetailPanel({ serviceKey }: { serviceKey: string }) {
  // Context-based: show cuisines only for cook
  const showCuisines = serviceKey === "cook";

  return (
    <div className="space-y-4 mt-3 border-l-2 border-primary/20 pl-4">
      <ServiceSkillsPanel serviceKey={serviceKey} />
      {showCuisines && <ServiceCuisinesPanel serviceKey={serviceKey} />}
    </div>
  );
}

// ── Main Services Manager (service-first architecture) ─
function ServicesManager() {
  const { services, loading, add, update, remove } = useServiceCategoriesAdmin();
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [newLabel, setNewLabel] = useState("");
  const [newIcon, setNewIcon] = useState("");
  const [iconTouched, setIconTouched] = useState(false);
  const { toast } = useToast();
  const { confirmDelete, dialog: deleteDialog } = useDeleteConfirm();

  const autoIcon = inferIconFromLabel(newLabel);
  const effectiveIcon = iconTouched && newIcon ? newIcon : autoIcon;

  const handleAdd = async () => {
    const label = newLabel.trim();
    if (!label) {
      toast({ title: "Service name required", variant: "destructive" });
      return;
    }
    const key = slugifyKey(label);
    if (!key) {
      toast({ title: "Invalid service name", variant: "destructive" });
      return;
    }
    if (services.some((s) => s.key === key)) {
      toast({ title: "Service already exists", variant: "destructive" });
      return;
    }
    const result = await add(label, key, effectiveIcon);
    if (result.ok) {
      setNewLabel(""); setNewIcon(""); setIconTouched(false);
      toast({ title: "Service created" });
    } else {
      const msg = /duplicate|unique/i.test(result.error || "") ? "Service already exists" : (result.error || "Unknown error");
      toast({ title: "Failed to add service", description: msg, variant: "destructive" });
    }
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">📋 Services → Skills → Context Fields</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex gap-2">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="icon" className="h-10 w-10 text-lg shrink-0" type="button">
                {effectiveIcon}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-64 p-2" align="start">
              <p className="text-xs text-muted-foreground mb-2">Pick an icon</p>
              <div className="grid grid-cols-6 gap-1">
                {ICON_OPTIONS.map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    onClick={() => { setNewIcon(ic); setIconTouched(true); }}
                    className={`h-9 w-9 rounded text-lg hover:bg-accent ${effectiveIcon === ic ? "bg-accent ring-1 ring-primary" : ""}`}
                  >
                    {ic}
                  </button>
                ))}
              </div>
            </PopoverContent>
          </Popover>
          <Input
            placeholder="Service name (e.g. House Maid, Driver)"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            className="flex-1"
            onKeyDown={(e) => e.key === "Enter" && handleAdd()}
          />
          <Button size="sm" onClick={handleAdd}><Plus className="mr-1 h-3 w-3" /> Add</Button>
        </div>

        <div className="space-y-1">
          {services.map((svc) => (
            <Collapsible key={svc.id} open={expandedKey === svc.key} onOpenChange={(open) => setExpandedKey(open ? svc.key : null)}>
              <div className="flex items-center gap-1">
                <CollapsibleTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                    {expandedKey === svc.key ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                  </Button>
                </CollapsibleTrigger>
                <Badge variant={svc.is_active ? "outline" : "secondary"} className="gap-1 text-xs">
                  {svc.icon} {svc.label}
                  <button onClick={() => update(svc.id, { is_active: !svc.is_active })} className="ml-0.5">
                    {svc.is_active ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                  </button>
                  <X className="h-3 w-3 cursor-pointer" onClick={async () => {
                    if (await confirmDelete({ entityName: svc.label, entityType: "service", isPermanent: true })) remove(svc.id);
                  }} />
                </Badge>
              </div>
              <CollapsibleContent>
                <ServiceDetailPanel serviceKey={svc.key} />
              </CollapsibleContent>
            </Collapsible>
          ))}
        </div>

        <div className="space-y-1">
          {services.map((svc) => (
            <Collapsible key={svc.id} open={expandedKey === svc.key} onOpenChange={(open) => setExpandedKey(open ? svc.key : null)}>
              <div className="flex items-center gap-1">
                <CollapsibleTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                    {expandedKey === svc.key ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                  </Button>
                </CollapsibleTrigger>
                <Badge variant={svc.is_active ? "outline" : "secondary"} className="gap-1 text-xs">
                  {svc.icon} {svc.label} <span className="text-muted-foreground">({svc.key})</span>
                  <button onClick={() => update(svc.id, { is_active: !svc.is_active })} className="ml-0.5">
                    {svc.is_active ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                  </button>
                  <X className="h-3 w-3 cursor-pointer" onClick={async () => {
                    if (await confirmDelete({ entityName: svc.label, entityType: "service", isPermanent: true })) remove(svc.id);
                  }} />
                </Badge>
              </div>
              <CollapsibleContent>
                <ServiceDetailPanel serviceKey={svc.key} />
              </CollapsibleContent>
            </Collapsible>
          ))}
        </div>
        {loading && <p className="text-xs text-muted-foreground">Loading...</p>}
      </CardContent>
      {deleteDialog}
    </Card>
  );
}

// ── Religions Manager ─────────────────────────────────
function ReligionsManager() {
  const { religions, loading, add, update, remove } = useReligionsAdmin();
  return (
    <ParentChildManager title="Religions & Communities" emoji="🙏" parentLabel="Religion" childLabel="Community"
      parents={religions} loading={loading} onAdd={add} onUpdate={update} onRemove={remove} useChildAdminHook={useCommunitiesAdmin} />
  );
}

// ── Simple flat managers ──────────────────────────────
function FlatManager({ title, emoji, items, loading, onAdd, onUpdate, onRemove, extraFields }: {
  title: string; emoji: string; items: any[]; loading: boolean;
  onAdd: (...args: any[]) => Promise<boolean>;
  onUpdate: (id: string, updates: any) => Promise<boolean>;
  onRemove: (id: string) => Promise<boolean>;
  extraFields?: { placeholder: string; key: string }[];
}) {
  const [newName, setNewName] = useState("");
  const [extraValues, setExtraValues] = useState<Record<string, string>>({});
  const { toast } = useToast();
  const { confirmDelete, dialog: deleteDialog } = useDeleteConfirm();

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
    if (ok) { setNewName(""); setExtraValues({}); toast({ title: `${title} added` }); }
    else toast({ title: "Failed", description: "May already exist", variant: "destructive" });
  };

  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-sm">{emoji} {title}</CardTitle></CardHeader>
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
              <X className="h-3 w-3 cursor-pointer" onClick={async () => {
                if (await confirmDelete({ entityName: item.name, entityType: title.toLowerCase().replace(/s$/, ""), isPermanent: true })) onRemove(item.id);
              }} />
            </Badge>
          ))}
        </div>
        {loading && <p className="text-xs text-muted-foreground">Loading...</p>}
      </CardContent>
      {deleteDialog}
    </Card>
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

import EditReasonsManager from "./EditReasonsManager";
import ContactRelationshipsManager from "./ContactRelationshipsManager";

export default function GlobalModulesManager() {
  return (
    <Tabs defaultValue="services">
      <TabsList className="mb-4 flex-wrap">
        <TabsTrigger value="services">📋 Services & Skills</TabsTrigger>
        <TabsTrigger value="religions">🙏 Religions</TabsTrigger>
        <TabsTrigger value="genders">👤 Genders</TabsTrigger>
        <TabsTrigger value="work_types">⏰ Work Types</TabsTrigger>
        <TabsTrigger value="edit_reasons">📝 Edit Reasons</TabsTrigger>
        <TabsTrigger value="contact_relationships">👨‍👩‍👧 Contact Relationships</TabsTrigger>
      </TabsList>

      <TabsContent value="services"><ServicesManager /></TabsContent>
      <TabsContent value="religions"><ReligionsManager /></TabsContent>
      <TabsContent value="genders"><GendersManager /></TabsContent>
      <TabsContent value="work_types"><WorkTypesManager /></TabsContent>
      <TabsContent value="edit_reasons"><EditReasonsManager /></TabsContent>
      <TabsContent value="contact_relationships"><ContactRelationshipsManager /></TabsContent>
    </Tabs>
  );
}
