import { useState, useEffect } from "react";
import AppLayout from "@/components/layout/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SERVICE_LABELS, ServiceType } from "@/types/maid";
import { SERVICE_SKILLS } from "@/data/serviceSkills";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Building2, Palette, BookOpen, Plus, Trash2, Save, FileText, Download, Share2, Shield, Check, X, AlertTriangle, MessageCircle, HelpCircle, Users, Globe, GitBranch, Pencil } from "lucide-react";
import DocumentationSection from "@/components/admin/DocumentationSection";
import OptionsManager from "@/components/admin/OptionsManager";
import { useTheme } from "@/components/ThemeProvider";
import ProfileTemplateSettings from "@/components/admin/ProfileTemplateSettings";
import { exportAllToExcel } from "@/lib/exportUtils";
import { useSkillsAdmin, useSuggestions } from "@/hooks/useSkills";
import UserManagement from "@/components/admin/UserManagement";
import GlobalModulesManager from "@/components/admin/GlobalModulesManager";
import PipelineStagesManager from "@/components/admin/PipelineStagesManager";
import ReasonsManager from "@/components/admin/ReasonsManager";
import SalaryPresetsManager from "@/components/admin/SalaryPresetsManager";
import LeadSourcesManager from "@/components/admin/LeadSourcesManager";
import ExportFieldsManager from "@/components/admin/ExportFieldsManager";
import RolePermissionsManager from "@/components/admin/RolePermissionsManager";
import { useDeleteConfirm } from "@/hooks/useDeleteConfirm";

function SkillsManager() {
  const { skills, loading, addSkill, updateSkill, deleteSkill } = useSkillsAdmin();
  const [selectedService, setSelectedService] = useState<ServiceType>("house_maid");
  const [newSkillName, setNewSkillName] = useState("");
  const { toast } = useToast();
  const { confirmDelete, dialog: deleteDialog } = useDeleteConfirm();

  const serviceSkills = skills.filter(s => s.service_type === selectedService);
  const staticSkills = SERVICE_SKILLS[selectedService] || [];
  // Show which static skills are NOT in DB yet
  const staticOnly = staticSkills.filter(s => !serviceSkills.some(ds => ds.name.toLowerCase() === s.toLowerCase()));

  const handleAdd = async () => {
    if (!newSkillName.trim()) return;
    const ok = await addSkill(newSkillName.trim(), selectedService);
    if (ok) { setNewSkillName(""); toast({ title: "Skill added" }); }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!(await confirmDelete({ entityName: name, entityType: "skill", isPermanent: true }))) return;
    await deleteSkill(id);
    toast({ title: "Skill deleted" });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {(Object.keys(SERVICE_LABELS) as ServiceType[]).map((s) => (
          <Badge key={s} variant={selectedService === s ? "default" : "outline"} className="cursor-pointer" onClick={() => setSelectedService(s)}>
            {SERVICE_LABELS[s]}
          </Badge>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">{SERVICE_LABELS[selectedService]} — Custom Skills</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2">
            <Input placeholder="New skill name..." value={newSkillName} onChange={(e) => setNewSkillName(e.target.value)} className="flex-1" onKeyDown={(e) => e.key === "Enter" && handleAdd()} />
            <Button size="sm" onClick={handleAdd}><Plus className="mr-1 h-3 w-3" /> Add</Button>
          </div>

          {serviceSkills.length > 0 && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-2">Custom (from database)</p>
              <div className="flex flex-wrap gap-2">
                {serviceSkills.map((skill) => (
                  <Badge key={skill.id} variant={skill.is_active ? "default" : "secondary"} className="gap-1 text-xs">
                    {skill.name}
                    <button onClick={() => updateSkill(skill.id, { is_active: !skill.is_active })} className="ml-1">
                      {skill.is_active ? "✓" : "○"}
                    </button>
                    <X className="h-3 w-3 cursor-pointer" onClick={() => handleDelete(skill.id, skill.name)} />
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {staticOnly.length > 0 && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-2">Static defaults (built-in)</p>
              <div className="flex flex-wrap gap-2">
                {staticOnly.map((skill) => (
                  <Badge key={skill} variant="outline" className="text-xs">{skill}</Badge>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
      {deleteDialog}
    </div>
  );
}

/**
 * Cascade rename across master tables + maids/clients/requirements
 * when admin corrects spelling on a pending suggestion.
 */
async function cascadeRename(fieldKey: string, oldValue: string, newValue: string): Promise<{ count: number; errors: string[] }> {
  if (oldValue.toLowerCase() === newValue.toLowerCase()) return { count: 0, errors: [] };
  let total = 0;
  const errors: string[] = [];

  // Helper: safe update with error capture (best-effort, never throws)
  const safe = async (label: string, fn: () => any) => {
    try {
      const res: any = await fn();
      if (res?.error) errors.push(`${label}: ${res.error.message}`);
    } catch (e: any) { errors.push(`${label}: ${e?.message || e}`); }
  };

  // community: field_name = "community:<religion>"
  if (fieldKey.startsWith("community")) {
    await safe("communities master", () => supabase.from("communities").update({ name: newValue } as any).ilike("name", oldValue));
    const { data: m } = await supabase.from("maids").select("id").ilike("community", oldValue);
    if (m?.length) { await safe("maids.community", () => supabase.from("maids").update({ community: newValue } as any).ilike("community", oldValue)); total += m.length; }
    const { data: c } = await supabase.from("clients").select("id").ilike("pref_caste", oldValue);
    if (c?.length) { await safe("clients.pref_caste", () => supabase.from("clients").update({ pref_caste: newValue } as any).ilike("pref_caste", oldValue)); total += c.length; }
    return { count: total, errors };
  }
  if (fieldKey === "religion") {
    await safe("religions master", () => supabase.from("religions").update({ name: newValue } as any).ilike("name", oldValue));
    const { data: m } = await supabase.from("maids").select("id").ilike("religion", oldValue);
    if (m?.length) { await safe("maids.religion", () => supabase.from("maids").update({ religion: newValue } as any).ilike("religion", oldValue)); total += m.length; }
    const { data: c } = await supabase.from("clients").select("id").ilike("pref_religion", oldValue);
    if (c?.length) { await safe("clients.pref_religion", () => supabase.from("clients").update({ pref_religion: newValue } as any).ilike("pref_religion", oldValue)); total += c.length; }
    return { count: total, errors };
  }
  if (fieldKey === "lead_source") {
    await safe("lead_sources master", () => supabase.from("lead_sources").update({ name: newValue } as any).ilike("name", oldValue));
    const { data: m } = await supabase.from("maids").select("id").ilike("lead_source", oldValue);
    if (m?.length) { await safe("maids.lead_source", () => supabase.from("maids").update({ lead_source: newValue } as any).ilike("lead_source", oldValue)); total += m.length; }
    const { data: c } = await supabase.from("clients").select("id").ilike("lead_source", oldValue);
    if (c?.length) { await safe("clients.lead_source", () => supabase.from("clients").update({ lead_source: newValue } as any).ilike("lead_source", oldValue)); total += c.length; }
    return { count: total, errors };
  }
  if (fieldKey === "lost_reason") {
    await safe("lost_reasons master", () => supabase.from("lost_reasons").update({ name: newValue } as any).ilike("name", oldValue));
    const { data: c } = await supabase.from("clients").select("id").ilike("lost_reason", oldValue);
    if (c?.length) { await safe("clients.lost_reason", () => supabase.from("clients").update({ lost_reason: newValue } as any).ilike("lost_reason", oldValue)); total += c.length; }
    const { data: r } = await supabase.from("client_requirements").select("id").ilike("pipeline_reason", oldValue);
    if (r?.length) { await safe("requirements.pipeline_reason", () => supabase.from("client_requirements").update({ pipeline_reason: newValue } as any).ilike("pipeline_reason", oldValue)); total += r.length; }
    return { count: total, errors };
  }
  if (fieldKey === "hold_reason") {
    await safe("hold_reasons master", () => supabase.from("hold_reasons").update({ name: newValue } as any).ilike("name", oldValue));
    const { data: c } = await supabase.from("clients").select("id").ilike("hold_reason", oldValue);
    if (c?.length) { await safe("clients.hold_reason", () => supabase.from("clients").update({ hold_reason: newValue } as any).ilike("hold_reason", oldValue)); total += c.length; }
    return { count: total, errors };
  }
  if (fieldKey === "pipeline_stage") {
    await safe("pipeline_stages master", () => supabase.from("pipeline_stages").update({ name: newValue } as any).ilike("name", oldValue));
    const { data: c } = await supabase.from("clients").select("id").ilike("pipeline_stage", oldValue);
    if (c?.length) { await safe("clients.pipeline_stage", () => supabase.from("clients").update({ pipeline_stage: newValue } as any).ilike("pipeline_stage", oldValue)); total += c.length; }
    const { data: r } = await supabase.from("client_requirements").select("id").ilike("pipeline_stage", oldValue);
    if (r?.length) { await safe("requirements.pipeline_stage", () => supabase.from("client_requirements").update({ pipeline_stage: newValue } as any).ilike("pipeline_stage", oldValue)); total += r.length; }
    return { count: total, errors };
  }
  if (fieldKey === "cuisine") {
    await safe("cuisines master", () => supabase.from("cuisines").update({ name: newValue } as any).ilike("name", oldValue));
    // cuisines stored inside maids.cook_details/clients/requirements jsonb — not auto-rewritten (best effort: master only)
    return { count: total, errors };
  }
  if (fieldKey === "dish") {
    await safe("dishes master", () => supabase.from("dishes").update({ name: newValue } as any).ilike("name", oldValue));
    return { count: total, errors };
  }
  if (["state", "city", "area", "location"].includes(fieldKey)) {
    const masterTable = fieldKey === "state" ? "states" : fieldKey === "city" ? "cities" : fieldKey === "area" ? "areas" : null;
    if (masterTable) await safe(`${masterTable} master`, () => supabase.from(masterTable as any).update({ name: newValue } as any).ilike("name", oldValue));
    const fieldMap: Record<string, { maid: string; cli: string; req: string }> = {
      state: { maid: "address_state", cli: "address_state", req: "hiring_address_state" },
      city: { maid: "address_city", cli: "address_city", req: "hiring_address_city" },
      area: { maid: "address_area", cli: "address_area", req: "hiring_address_area" },
      location: { maid: "work_area", cli: "location", req: "location" },
    };
    const map = fieldMap[fieldKey];
    const { data: m } = await supabase.from("maids").select("id").ilike(map.maid, oldValue);
    if (m?.length) { await safe(`maids.${map.maid}`, () => supabase.from("maids").update({ [map.maid]: newValue } as any).ilike(map.maid, oldValue)); total += m.length; }
    const { data: c } = await supabase.from("clients").select("id").ilike(map.cli, oldValue);
    if (c?.length) { await safe(`clients.${map.cli}`, () => supabase.from("clients").update({ [map.cli]: newValue } as any).ilike(map.cli, oldValue)); total += c.length; }
    const { data: r } = await supabase.from("client_requirements").select("id").ilike(map.req, oldValue);
    if (r?.length) { await safe(`requirements.${map.req}`, () => supabase.from("client_requirements").update({ [map.req]: newValue } as any).ilike(map.req, oldValue)); total += r.length; }
    return { count: total, errors };
  }
  return { count: 0, errors };
}

function SuggestionsManager() {
  const { suggestions, updateStatus, refetch } = useSuggestions();
  const { toast } = useToast();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [edits, setEdits] = useState<Record<string, string>>({});

  const pending = suggestions.filter(s => s.status === "pending");
  const handled = suggestions.filter(s => s.status !== "pending");

  const handleApprove = async (s: any) => {
    const finalValue = (edits[s.id] ?? s.value).trim();
    if (!finalValue) { toast({ title: "Value cannot be empty", variant: "destructive" }); return; }

    const wasCorrected = finalValue.toLowerCase() !== s.value.trim().toLowerCase();

    await supabase.from("field_suggestions")
      .update({ status: "approved", value: finalValue, corrected_value: wasCorrected ? finalValue : null } as any)
      .eq("id", s.id);

    let cascadeNote = "";
    if (wasCorrected) {
      const { count, errors } = await cascadeRename(s.field_name, s.value, finalValue);
      if (count > 0) cascadeNote = ` (${count} record${count > 1 ? "s" : ""} updated)`;
      if (errors.length > 0) {
        toast({
          title: "Cascade had partial errors",
          description: errors.slice(0, 3).join(" · "),
          variant: "destructive",
        });
      }
    }

    toast({ title: `"${finalValue}" approved ✅${cascadeNote}` });
    setEdits((p) => { const { [s.id]: _, ...rest } = p; return rest; });
    setEditingId(null);
    await refetch();
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader><CardTitle className="text-sm">Pending Suggestions ({pending.length})</CardTitle></CardHeader>
        <CardContent>
          {pending.length === 0 ? (
            <p className="text-sm text-muted-foreground">No pending suggestions</p>
          ) : (
            <div className="space-y-2">
              {pending.map((s) => {
                const editVal = edits[s.id] ?? s.value;
                const isEditing = editingId === s.id;
                const isEdited = editVal.trim() !== s.value.trim();
                return (
                  <div key={s.id} className="flex items-center justify-between gap-2 rounded-md border p-2">
                    <div className="flex-1 min-w-0 space-y-1">
                      {isEditing ? (
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-muted-foreground line-through truncate max-w-[35%]">{s.value}</span>
                          <span className="text-muted-foreground">→</span>
                          <Input
                            autoFocus
                            value={editVal}
                            onChange={(e) => setEdits((p) => ({ ...p, [s.id]: e.target.value }))}
                            onKeyDown={(e) => { if (e.key === "Enter") handleApprove(s); if (e.key === "Escape") setEditingId(null); }}
                            className="h-7 text-sm font-medium flex-1"
                            placeholder="Corrected value..."
                          />
                        </div>
                      ) : isEdited ? (
                        <p className="text-sm font-medium truncate">
                          <span className="text-muted-foreground line-through mr-1.5">{s.value}</span>
                          <span className="text-muted-foreground mr-1.5">→</span>
                          <span className="text-primary">{editVal}</span>
                        </p>
                      ) : (
                        <p className="text-sm font-medium truncate">{editVal}</p>
                      )}
                      <p className="text-[10px] text-muted-foreground">
                        Field: {s.field_name} · By: {s.created_by}
                        {s.field_name === "location" && (
                          <Badge variant="outline" className="ml-2 text-[8px] px-1 py-0 border-amber-400 text-amber-600 bg-amber-50">📍 Location</Badge>
                        )}
                      </p>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <Button size="icon" variant="ghost" className="h-7 w-7"
                        title={isEditing ? "Done editing" : "Edit value"}
                        onClick={() => setEditingId(isEditing ? null : s.id)}>
                        <Pencil className={`h-4 w-4 ${isEditing ? "text-primary" : "text-muted-foreground"}`} />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-green-600"
                        title={isEdited ? `Save & Approve as "${editVal.trim()}"` : "Approve"}
                        onClick={() => handleApprove(s)}>
                        <Check className="h-4 w-4" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive"
                        title="Reject"
                        onClick={() => updateStatus(s.id, "rejected")}>
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {handled.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-sm">History</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-1">
              {handled.slice(0, 20).map((s) => {
                const corrected = (s as any).corrected_value;
                return (
                  <div key={s.id} className="flex items-center gap-2 text-xs">
                    <Badge variant={s.status === "approved" ? "default" : "secondary"} className="text-[10px]">{s.status}</Badge>
                    {corrected && corrected.toLowerCase() !== s.value.toLowerCase() ? (
                      <span>
                        <span className="text-muted-foreground line-through">{s.value}</span>
                        <span className="text-muted-foreground mx-1">→</span>
                        <span className="font-medium">{corrected}</span>
                      </span>
                    ) : (
                      <span>{s.value}</span>
                    )}
                    <span className="text-muted-foreground">({s.field_name})</span>
                    {s.status === "approved" && s.field_name === "location" && (
                      <Badge variant="outline" className="text-[8px] px-1 py-0 border-green-400 text-green-600 bg-green-50">✅ Added to list</Badge>
                    )}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function WhatsAppTemplatesManager() {
  const [templates, setTemplates] = useState<any[]>([]);
  const [newName, setNewName] = useState("");
  const [newBody, setNewBody] = useState("");
  const [newCat, setNewCat] = useState("general");
  const { toast } = useToast();

  useEffect(() => { fetchTemplates(); }, []);

  const fetchTemplates = async () => {
    const { data } = await supabase.from("whatsapp_templates").select("*").order("created_at");
    if (data) setTemplates(data);
  };

  const addTemplate = async () => {
    if (!newName || !newBody) return;
    await supabase.from("whatsapp_templates").insert({ name: newName, body: newBody, category: newCat });
    toast({ title: "Template added" });
    setNewName(""); setNewBody(""); setNewCat("general");
    fetchTemplates();
  };

  const deleteTemplate = async (id: string) => {
    await supabase.from("whatsapp_templates").delete().eq("id", id);
    fetchTemplates();
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader><CardTitle className="text-sm">Add WhatsApp Template</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Template Name</Label>
              <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Job Offer" />
            </div>
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Input value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="maid, client, campaign" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Message Body</Label>
            <Textarea value={newBody} onChange={(e) => setNewBody(e.target.value)} rows={4} placeholder="Use {{name}}, {{location}}, {{services}}, {{salary}}, {{budget}}, {{experience}}..." />
            <p className="text-[10px] text-muted-foreground">Variables: {"{{name}}, {{location}}, {{services}}, {{salary}}, {{budget}}, {{experience}}"}</p>
          </div>
          <Button size="sm" onClick={addTemplate} disabled={!newName || !newBody}>
            <Plus className="mr-1 h-3 w-3" /> Add Template
          </Button>
        </CardContent>
      </Card>

      {templates.map((t) => (
        <Card key={t.id}>
          <CardContent className="flex items-start justify-between p-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="font-medium text-foreground text-sm">{t.name}</p>
                <Badge variant="outline" className="text-[10px]">{t.category}</Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground whitespace-pre-wrap line-clamp-3">{t.body}</p>
            </div>
            <Button variant="ghost" size="icon" className="shrink-0" onClick={() => deleteTemplate(t.id)}>
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </CardContent>
        </Card>
      ))}
      {templates.length === 0 && <p className="text-center text-sm text-muted-foreground py-4">No templates yet.</p>}
    </div>
  );
}

export default function AdminSettings() {
  const [companyName, setCompanyName] = useState("kaamvali.com");
  const [logoUrl, setLogoUrl] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#f97316");
  const [maxEmployees, setMaxEmployees] = useState(10);
  const [companyPhone, setCompanyPhone] = useState("");
  const [kbText, setKbText] = useState("");
  const [kbArticles, setKbArticles] = useState<any[]>([]);
  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");
  const [newCategory, setNewCategory] = useState("general");
  const [sharingEnabled, setSharingEnabled] = useState(true);
  const [exportEnabled, setExportEnabled] = useState(true);
  const [dailyWhatsappLimit, setDailyWhatsappLimit] = useState(50);
  const [bulkDeleteLimit, setBulkDeleteLimit] = useState(10);
  const [publicFields, setPublicFields] = useState<Record<string, boolean>>({
    name: true, location: true, skills: true, salary: true, photo: true, experience: true,
  });
  const { toast } = useToast();
  const { setPrimaryColor: setThemeColor } = useTheme();

  useEffect(() => {
    loadSettings();
    loadKnowledgeBase();
  }, []);

  const loadSettings = async () => {
    const { data } = await supabase.from("company_settings").select("*").limit(1).maybeSingle();
    if (data) {
      setCompanyName(data.company_name);
      setLogoUrl(data.logo_url || "");
      setPrimaryColor(data.primary_color || "#f97316");
      setMaxEmployees(data.max_employees || 10);
      setCompanyPhone((data as any).company_phone || "");
      setKbText(data.knowledge_base_text || "");
      setSharingEnabled((data as any).sharing_enabled ?? true);
      setExportEnabled((data as any).export_enabled ?? true);
      setDailyWhatsappLimit((data as any).daily_whatsapp_limit || 50);
      setBulkDeleteLimit((data as any).bulk_delete_limit || 10);
      if ((data as any).public_fields) setPublicFields((data as any).public_fields);
    }
  };

  const loadKnowledgeBase = async () => {
    const { data } = await supabase.from("knowledge_base").select("*").order("created_at", { ascending: false });
    if (data) setKbArticles(data);
  };

  const saveSettings = async () => {
    const settingsPayload: any = {
      company_name: companyName,
      logo_url: logoUrl || null,
      primary_color: primaryColor,
      max_employees: maxEmployees,
      knowledge_base_text: kbText || null,
      company_phone: companyPhone,
      sharing_enabled: sharingEnabled,
      export_enabled: exportEnabled,
      daily_whatsapp_limit: dailyWhatsappLimit,
      bulk_delete_limit: bulkDeleteLimit,
      public_fields: publicFields,
    };
    const { data: existing } = await supabase.from("company_settings").select("id").limit(1).maybeSingle();
    if (existing) {
      await supabase.from("company_settings").update(settingsPayload).eq("id", existing.id);
    } else {
      await supabase.from("company_settings").insert(settingsPayload);
    }
    setThemeColor(primaryColor);
    toast({ title: "Settings Saved", description: "Company settings updated" });
  };

  const addKbArticle = async () => {
    if (!newTitle || !newContent) return;
    const { error } = await supabase.from("knowledge_base").insert({
      title: newTitle, content: newContent, category: newCategory,
    });
    if (!error) {
      toast({ title: "Article Added" });
      setNewTitle(""); setNewContent("");
      loadKnowledgeBase();
    }
  };

  const deleteKbArticle = async (id: string) => {
    await supabase.from("knowledge_base").delete().eq("id", id);
    loadKnowledgeBase();
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.split(".").pop();
    const path = `logos/company_logo.${ext}`;
    const { error } = await supabase.storage.from("maid-documents").upload(path, file, { upsert: true });
    if (!error) {
      const { data } = supabase.storage.from("maid-documents").getPublicUrl(path);
      setLogoUrl(data.publicUrl);
      toast({ title: "Logo Uploaded" });
    }
  };

  const togglePublicField = (field: string) => {
    setPublicFields((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  return (
    <AppLayout>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-bold text-foreground">Admin Settings</h2>
        {exportEnabled && (
          <Button variant="outline" size="sm" onClick={async () => {
            const [{ data: md }, { data: cd }] = await Promise.all([
              supabase.from("maids").select("*"),
              supabase.from("clients").select("*"),
            ]);
            exportAllToExcel(md as any[] || [], cd as any[] || []);
          }}>
            <Download className="mr-1 h-3 w-3" /> Export All Data
          </Button>
        )}
      </div>

      <SettingsShell
        branding={
          <Card>
            <CardHeader><CardTitle className="text-sm">Company Branding & Access</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Company Name</Label>
                  <Input value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Company Phone (shown on public profiles)</Label>
                  <Input value={companyPhone} onChange={(e) => setCompanyPhone(e.target.value)} placeholder="e.g. 9876543210" />
                </div>
                <div className="space-y-1.5">
                  <Label>Primary Color</Label>
                  <div className="flex gap-2">
                    <input type="color" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} className="h-10 w-14 cursor-pointer rounded border border-input" />
                    <Input value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} className="flex-1" />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Company Logo</Label>
                  <Input type="file" accept="image/*" onChange={handleLogoUpload} />
                  {logoUrl && <img src={logoUrl} alt="Logo" className="mt-2 h-12 rounded" />}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Switch checked={exportEnabled} onCheckedChange={setExportEnabled} />
                <Label>Enable Excel Data Export</Label>
              </div>
              <div className="space-y-1.5">
                <Label>Bulk Delete Limit (max records per batch)</Label>
                <Input type="number" value={bulkDeleteLimit} onChange={(e) => setBulkDeleteLimit(parseInt(e.target.value) || 10)} min={1} max={100} />
                <p className="text-[10px] text-muted-foreground">Controls how many records can be deleted at once in selection mode.</p>
              </div>
              <Button onClick={saveSettings}><Save className="mr-2 h-4 w-4" /> Save Settings</Button>
            </CardContent>
          </Card>
        }
        sharing={
          <Card>
            <CardHeader><CardTitle className="text-sm flex items-center gap-2"><Shield className="h-4 w-4" /> Public Profile Sharing</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <Switch checked={sharingEnabled} onCheckedChange={setSharingEnabled} />
                <Label>Enable Public Profile Links</Label>
              </div>
              <div className="space-y-3">
                <Label className="text-sm font-medium">Fields visible on public profiles:</Label>
                {["name", "location", "skills", "salary", "photo", "experience"].map((field) => (
                  <div key={field} className="flex items-center gap-3">
                    <Switch checked={publicFields[field] ?? true} onCheckedChange={() => togglePublicField(field)} />
                    <Label className="capitalize">{field}</Label>
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">⚠️ Maid phone numbers are NEVER shown on public profiles. Only the company phone is displayed.</p>
              <Button onClick={saveSettings}><Save className="mr-2 h-4 w-4" /> Save Settings</Button>
            </CardContent>
          </Card>
        }
        whatsapp={
          <div className="space-y-4">
            <Card>
              <CardHeader><CardTitle className="text-sm">WhatsApp Settings</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Daily Message Limit</Label>
                  <Input type="number" value={dailyWhatsappLimit} onChange={(e) => setDailyWhatsappLimit(parseInt(e.target.value) || 50)} />
                  <p className="text-[10px] text-muted-foreground">Maximum messages per day to prevent WhatsApp restrictions</p>
                </div>
                <Button onClick={saveSettings}><Save className="mr-2 h-4 w-4" /> Save Settings</Button>
              </CardContent>
            </Card>
            <WhatsAppTemplatesManager />
          </div>
        }
        knowledge={
          <div className="space-y-4">
            <Card>
              <CardHeader><CardTitle className="text-sm">Add Knowledge Base Article</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Title</Label>
                    <Input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="e.g. Working Hours Policy" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Category</Label>
                    <Input value={newCategory} onChange={(e) => setNewCategory(e.target.value)} placeholder="e.g. policy, terms, faq" />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Content</Label>
                  <Textarea value={newContent} onChange={(e) => setNewContent(e.target.value)} rows={4} placeholder="Article content..." />
                </div>
                <Button onClick={addKbArticle} disabled={!newTitle || !newContent} size="sm">
                  <Plus className="mr-1 h-3 w-3" /> Add Article
                </Button>
              </CardContent>
            </Card>
            <div className="space-y-3">
              {kbArticles.map((article) => (
                <Card key={article.id}>
                  <CardContent className="flex items-start justify-between p-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-foreground text-sm">{article.title}</p>
                        <Badge variant="outline" className="text-[10px]">{article.category}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{article.content}</p>
                    </div>
                    <Button variant="ghost" size="icon" className="shrink-0" onClick={() => deleteKbArticle(article.id)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </CardContent>
                </Card>
              ))}
              {kbArticles.length === 0 && (
                <p className="text-center text-sm text-muted-foreground py-8">No articles yet.</p>
              )}
            </div>
          </div>
        }
        options={<OptionsManager />}
        suggestions={<SuggestionsManager />}
        template={<ProfileTemplateSettings />}
        docs={<DocumentationSection />}
        users={<UserManagement />}
        global={<GlobalModulesManager />}
        pipeline={<PipelineStagesManager />}
        reasons={
          <div className="space-y-4">
            <ReasonsManager table="lost_reasons" title="Lost Reasons" />
            <ReasonsManager table="hold_reasons" title="On Hold Reasons" />
          </div>
        }
        formpack={
          <div className="space-y-4">
            <SalaryPresetsManager />
            <LeadSourcesManager />
          </div>
        }
        exportFields={<ExportFieldsManager />}
        permissions={<RolePermissionsManager />}
      />
    </AppLayout>
  );
}

// ── Grouped sidebar shell ──────────────────────────────────────────────────
type PanelKey =
  | "branding" | "sharing" | "whatsapp"
  | "options" | "suggestions" | "global" | "formpack" | "reasons"
  | "pipeline" | "template" | "exportFields"
  | "users" | "permissions"
  | "knowledge" | "docs";

const NAV_GROUPS: { label: string; items: { key: PanelKey; label: string; icon: any }[] }[] = [
  {
    label: "Company",
    items: [
      { key: "branding", label: "Branding", icon: Building2 },
      { key: "sharing", label: "Sharing", icon: Share2 },
      { key: "whatsapp", label: "WhatsApp", icon: MessageCircle },
    ],
  },
  {
    label: "Data & Fields",
    items: [
      { key: "options", label: "Options", icon: Shield },
      { key: "suggestions", label: "Suggestions", icon: AlertTriangle },
      { key: "global", label: "Global Modules", icon: Globe },
      { key: "formpack", label: "Form Pack", icon: FileText },
      { key: "reasons", label: "Reasons", icon: AlertTriangle },
    ],
  },
  {
    label: "Workflow",
    items: [
      { key: "pipeline", label: "Pipeline", icon: GitBranch },
      { key: "template", label: "PDF Template", icon: FileText },
      { key: "exportFields", label: "Export Fields", icon: Download },
    ],
  },
  {
    label: "Access",
    items: [
      { key: "users", label: "Users", icon: Users },
      { key: "permissions", label: "Role Permissions", icon: Shield },
    ],
  },
  {
    label: "Help",
    items: [
      { key: "knowledge", label: "Knowledge Base", icon: BookOpen },
      { key: "docs", label: "Docs", icon: HelpCircle },
    ],
  },
];

function SettingsShell(panels: Record<PanelKey, React.ReactNode>) {
  const initial = (typeof window !== "undefined" && (window.location.hash.replace("#", "") as PanelKey)) || "branding";
  const [active, setActive] = useState<PanelKey>(
    NAV_GROUPS.some(g => g.items.some(i => i.key === initial)) ? initial : "branding"
  );

  useEffect(() => {
    if (window.location.hash.replace("#", "") !== active) {
      window.history.replaceState(null, "", `#${active}`);
    }
  }, [active]);

  const activeGroup = NAV_GROUPS.find(g => g.items.some(i => i.key === active));
  const activeItem = activeGroup?.items.find(i => i.key === active);

  return (
    <div className="grid gap-4 md:grid-cols-[220px_1fr]">
      {/* Mobile dropdown */}
      <div className="md:hidden">
        <select
          value={active}
          onChange={(e) => setActive(e.target.value as PanelKey)}
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
        >
          {NAV_GROUPS.map(g => (
            <optgroup key={g.label} label={g.label}>
              {g.items.map(i => <option key={i.key} value={i.key}>{i.label}</option>)}
            </optgroup>
          ))}
        </select>
      </div>

      {/* Sidebar */}
      <nav className="hidden md:block rounded-lg border bg-card p-2 h-fit sticky top-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="mb-3 last:mb-0">
            <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = active === item.key;
                return (
                  <button
                    key={item.key}
                    onClick={() => setActive(item.key)}
                    className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-xs text-left transition-colors border-l-2 ${
                      isActive
                        ? "bg-primary/10 text-primary border-primary font-medium"
                        : "text-foreground/80 border-transparent hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Panel */}
      <div className="min-w-0">
        <div className="mb-3 text-xs text-muted-foreground">
          {activeGroup?.label} <span className="mx-1">›</span>
          <span className="text-foreground font-medium">{activeItem?.label}</span>
        </div>
        {panels[active]}
      </div>
    </div>
  );
}

    </AppLayout>
  );
}
