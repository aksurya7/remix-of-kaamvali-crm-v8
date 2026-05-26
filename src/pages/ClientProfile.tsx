import { useParams, Link, useNavigate } from "react-router-dom";
import { useState, useEffect, useMemo } from "react";
import AppLayout from "@/components/layout/AppLayout";
import { SERVICE_LABELS, SERVICE_ICONS, ServiceType } from "@/types/maid";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Phone, MapPin, IndianRupee, Loader2, Edit, Trash2, MessageCircle, History, User, Calendar, Mail, ChevronDown, ChevronUp, Pencil, Check, X, Copy, RefreshCw, ShieldBan, FileText } from "lucide-react";
import { toast as sonnerToast } from "sonner";
import { format, differenceInDays } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { logActivity } from "@/lib/activityLogger";
import ProfileCompletionBar from "@/components/ProfileCompletionBar";
import { getClientCompletion } from "@/lib/profileCompletion";
import ChangeLogPanel from "@/components/ChangeLogPanel";
import DeleteConfirmDialog from "@/components/DeleteConfirmDialog";
import RevenueTracker from "@/components/RevenueTracker";
import AssignmentManager from "@/components/shared/AssignmentManager";
import ShareHistoryPanel from "@/components/shared/ShareHistoryPanel";
import SharePipelineView from "@/components/shared/SharePipelineView";
import ClientRequirementsManager from "@/components/shared/ClientRequirementsManager";
import ReplacementTracker from "@/components/shared/ReplacementTracker";
import SectionEditor from "@/components/edit/SectionEditor";
import ServiceSelector from "@/components/shared/ServiceSelector";
import ContractsList from "@/components/shared/ContractsList";
import { useServiceCategories } from "@/hooks/useServiceCategories";
import BlacklistDialog from "@/components/shared/BlacklistDialog";
import BlacklistWarningDialog from "@/components/shared/BlacklistWarningDialog";
import ContractTriggerPicker from "@/components/shared/ContractTriggerPicker";

export default function ClientProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [client, setClient] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showHistory, setShowHistory] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  // legacy edit dialog removed — inline editing via SectionEditor
  const [blacklistOpen, setBlacklistOpen] = useState(false);
  const [blacklistWarningOpen, setBlacklistWarningOpen] = useState(false);
  const [contractPickerOpen, setContractPickerOpen] = useState(false);
  const [pipelineStages, setPipelineStages] = useState<any[]>([]);
  const [editingServices, setEditingServices] = useState(false);
  const [tempServices, setTempServices] = useState<string[]>([]);
  const [reqExpanded, setReqExpanded] = useState(true);
  const [replacementRequests, setReplacementRequests] = useState<any[]>([]);
  const [replacementHistory, setReplacementHistory] = useState<any[]>([]);
  const [clientContracts, setClientContracts] = useState<any[]>([]);
  const [maidNames, setMaidNames] = useState<Record<string, string>>({});
  const [sectionsOpen, setSectionsOpen] = useState<Record<string, boolean>>({
    contract: true, assignments: true, replacementTracker: true, replacements: true, contracts: true, pipeline: false, revenue: false,
  });
  const { toast } = useToast();
  const { labelMap, iconMap } = useServiceCategories();

  const toggleSection = (key: string) => setSectionsOpen(p => ({ ...p, [key]: !p[key] }));

  useEffect(() => {
    const fetch = async () => {
      const [{ data: c }, { data: ps }, { data: rr }, { data: rh }, { data: ct }] = await Promise.all([
        supabase.from("clients").select("*").eq("id", id!).maybeSingle(),
        supabase.from("pipeline_stages").select("*").order("sort_order"),
        supabase.from("replacement_requests").select("*").eq("client_id", id!).order("created_at", { ascending: false }),
        supabase.from("client_replacements").select("*").eq("client_id", id!).order("created_at", { ascending: false }),
        supabase.from("contracts").select("id, maid_id, status, replacements_used, replacements_allowed, start_date, end_date").eq("client_id", id!),
      ]);
      if (c) {
        setClient(c);
        if ((c as any).is_blacklisted) setBlacklistWarningOpen(true);
      }
      if (ps) setPipelineStages(ps);
      setReplacementRequests(rr || []);
      setReplacementHistory(rh || []);
      setClientContracts(ct || []);
      const maidIds = new Set<string>();
      (rr || []).forEach((r: any) => { if (r.current_maid_id) maidIds.add(r.current_maid_id); if (r.new_maid_id) maidIds.add(r.new_maid_id); });
      (rh || []).forEach((r: any) => { if (r.old_maid_id) maidIds.add(r.old_maid_id); if (r.new_maid_id) maidIds.add(r.new_maid_id); });
      (ct || []).forEach((c: any) => { if (c.maid_id) maidIds.add(c.maid_id); });
      if (maidIds.size > 0) {
        const { data: maids } = await supabase.from("maids").select("id, name").in("id", Array.from(maidIds));
        if (maids) setMaidNames(Object.fromEntries(maids.map((m: any) => [m.id, m.name])));
      }
      setLoading(false);
    };
    fetch();
  }, [id]);

  const deleteClient = async () => {
    await supabase.from("clients").update({ deleted_at: new Date().toISOString() } as any).eq("id", id!);
    logActivity("record_deleted", `Soft-deleted client "${client?.client_name}"`, "client", id);
    toast({ title: "Client moved to trash" });
    navigate("/clients");
  };

  const saveServices = async () => {
    const { error } = await supabase.from("clients").update({ services_needed: tempServices }).eq("id", id!);
    if (error) { toast({ title: "Error", variant: "destructive" }); return; }
    setClient({ ...client, services_needed: tempServices });
    setEditingServices(false);
    toast({ title: "Services updated ✅" });
  };

  if (loading) return <AppLayout><div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div></AppLayout>;

  if (!client) {
    return (
      <AppLayout>
        <div className="flex flex-col items-center justify-center py-16">
          <p className="text-sm text-muted-foreground">Client not found</p>
          <Link to="/clients"><Button variant="outline" size="sm" className="mt-3">Back to Clients</Button></Link>
        </div>
      </AppLayout>
    );
  }

  const completion = getClientCompletion(client);
  const services = (client.services_needed || []) as string[];
  const daysLeft = client.contract_end_date
    ? Math.max(0, Math.ceil((new Date(client.contract_end_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : null;

  return (
    <AppLayout>
      <div className="max-w-full">
        {/* Top bar */}
        <div className="mb-2 flex items-center gap-1.5 flex-wrap">
          <Link to="/clients"><Button variant="ghost" size="sm" className="h-7 px-2 text-xs"><ArrowLeft className="mr-1 h-3 w-3" /> Back</Button></Link>
          <div className="flex-1" />
          {/* Inline editing — Edit button removed. Use field-level pencil icons in sections below. */}
          <Button size="sm" className="h-7 px-2 text-xs" variant={showHistory ? "default" : "outline"} onClick={() => setShowHistory((s) => !s)}>
            <History className="mr-1 h-3 w-3" /> History
          </Button>
          <Button size="sm" className="h-7 px-2 text-xs" variant="outline" onClick={() => window.open(`tel:${client.phone}`)}>
            <Phone className="mr-1 h-3 w-3" /> Call
          </Button>
          <Button size="sm" className="h-7 px-2 text-xs" onClick={() => window.open(`https://wa.me/91${client.phone.replace(/\D/g, "")}`, "_blank")}>
            <MessageCircle className="mr-1 h-3 w-3" /> WhatsApp
          </Button>
          <Button size="sm" className="h-7 px-2 text-xs" variant="default" onClick={() => setContractPickerOpen(true)}>
            <FileText className="mr-1 h-3 w-3" /> Create Contract
          </Button>
          <Button size="sm" className="h-7 px-2 text-xs" variant={!client.is_blacklisted ? "outline" : "destructive"} onClick={() => setBlacklistOpen(true)}>
            <ShieldBan className="mr-1 h-3 w-3" /> {client.is_blacklisted ? "Blacklisted" : "Blacklist"}
          </Button>
          <Button size="sm" className="h-7 w-7 p-0" variant="destructive" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="h-3 w-3" />
          </Button>
        </div>

        {/* Header card - compact */}
        <Card className="mb-2 overflow-hidden">
          <div className="bg-gradient-to-r from-primary/10 to-primary/5 px-4 py-3">
            <div className="flex gap-3 items-start">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/20 text-xl font-bold text-primary">
                {client.client_name.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h1 className="text-lg font-bold text-foreground">{client.client_name}</h1>
                  {client.client_id && (
                    <Badge
                      variant="outline"
                      className="text-[9px] font-mono cursor-pointer hover:bg-muted h-4"
                      onClick={() => { navigator.clipboard.writeText(client.client_id); sonnerToast("Copied", { description: client.client_id }); }}
                    >
                      {client.client_id} 📋
                    </Badge>
                  )}
                  <Badge variant={client.status === "open" ? "default" : "secondary"} className="text-[10px] h-4">{client.status}</Badge>
                   {client.pipeline_stage && <Badge variant="outline" className="text-[9px] h-4">{client.pipeline_stage}</Badge>}
                   {client.is_blacklisted && (
                     <Badge variant="destructive" className="text-[9px] h-4 gap-1"><ShieldBan className="h-2.5 w-2.5" /> 🚫 Blacklisted</Badge>
                   )}
                </div>
                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1"><Phone className="h-3 w-3" /> {client.phone}</span>
                  <span className="flex items-center gap-1"><MapPin className="h-3 w-3" /> {client.location || "—"}</span>
                  <span className="flex items-center gap-1"><IndianRupee className="h-3 w-3" /> ₹{(client.budget_min / 1000).toFixed(0)}-{(client.budget_max / 1000).toFixed(0)}K</span>
                  <span className="flex items-center gap-1"><User className="h-3 w-3" /> {client.assigned_to || "Unassigned"}</span>
                  {client.email && <span className="flex items-center gap-1"><Mail className="h-3 w-3" /> {client.email}</span>}
                </div>
              </div>
            </div>
            <div className="mt-2">
              <ProfileCompletionBar percentage={completion.percentage} missing={completion.missing} />
            </div>
          </div>

          <CardContent className="px-4 py-2 space-y-2">
            {/* Services */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-semibold text-muted-foreground">Services:</span>
              {editingServices ? (
                <>
                  <ServiceSelector selected={tempServices} onChange={setTempServices} variant="badges" />
                  <Button variant="ghost" size="sm" className="h-5 px-1.5 text-[10px]" onClick={saveServices}><Check className="h-3 w-3" /></Button>
                  <Button variant="ghost" size="sm" className="h-5 px-1.5 text-[10px]" onClick={() => setEditingServices(false)}><X className="h-3 w-3" /></Button>
                </>
              ) : (
                <>
                  {services.length > 0 ? services.map((s) => (
                    <Badge key={s} className="text-[10px] h-5">{iconMap[s]} {labelMap[s] || s}</Badge>
                  )) : (
                    <span className="text-[10px] text-muted-foreground">None</span>
                  )}
                  <Button variant="ghost" size="sm" className="h-5 px-1.5 text-[10px]" onClick={() => { setEditingServices(true); setTempServices([...services]); }}>
                    <Pencil className="h-2.5 w-2.5" />
                  </Button>
                </>
              )}
            </div>

            {/* Details grid - 4 cols on desktop */}
            <div className="grid grid-cols-3 gap-x-4 gap-y-1 text-xs sm:grid-cols-4 lg:grid-cols-6">
              <Detail label="Work Type" value={(client.work_type || "full_time").replace(/_/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase())} />
              <Detail label="Hours" value={`${client.hours_needed || 8} hrs`} />
              {client.timing && <Detail label="Timing" value={client.timing} />}
              {client.bhk && <Detail label="BHK" value={client.bhk} />}
              {client.num_persons && <Detail label="Family" value={`${client.num_persons} persons`} />}
              <Detail label="Lead Type" value={(client.lead_type || "unknown").replace(/_/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase())} />
              {client.lead_score > 0 && <Detail label="Score" value={`${client.lead_score}/10`} />}
              {client.ready_to_pay_status && <Detail label="Ready to Pay" value={client.ready_to_pay_status.replace(/_/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase())} />}
              {client.max_replacements && <Detail label="Replacements" value={`${client.replacements_used || 0}/${client.max_replacements}`} />}
              {client.date_of_birth && <Detail label="Birthday" value={new Date(client.date_of_birth).toLocaleDateString()} />}
              {client.marriage_anniversary && <Detail label="Anniversary" value={new Date(client.marriage_anniversary).toLocaleDateString()} />}
            </div>
            {client.special_requirements && (
              <p className="text-[10px] text-muted-foreground"><span className="font-semibold">Notes:</span> {client.special_requirements}</p>
            )}
          </CardContent>
        </Card>

        {/* Inline editable sections — canonical edit engine */}
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-2 mb-2">
          <SectionEditor entity="client" sectionKey="identity" recordId={client.id} record={client} onSaved={(next) => setClient(next)} />
          <SectionEditor entity="client" sectionKey="address" recordId={client.id} record={client} onSaved={(next) => setClient(next)} />
          <SectionEditor entity="client" sectionKey="lead" recordId={client.id} record={client} onSaved={(next) => setClient(next)} />
          <SectionEditor entity="client" sectionKey="commercial" recordId={client.id} record={client} onSaved={(next) => setClient(next)} />
          <SectionEditor entity="client" sectionKey="preferences" recordId={client.id} record={client} onSaved={(next) => setClient(next)} />
        </div>

        {/* Two-column layout on desktop */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
          {/* Left column */}
          <div className="space-y-2">
            {/* Requirements */}
            <Card>
              <CardContent className="p-3">
                <button className="w-full flex items-center justify-between" onClick={() => setReqExpanded(!reqExpanded)}>
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm">📌</span>
                    <h3 className="text-xs font-semibold text-foreground">Requirements</h3>
                  </div>
                  {reqExpanded ? <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />}
                </button>
                {reqExpanded && (
                  <div className="mt-2">
                    <ClientRequirementsManager clientId={client.id} />
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Contract Info (enrolled only) */}
            {client.enrolled_status === "enrolled" && (
              <CollapsibleSection title="📄 Contract" sectionKey="contract" open={sectionsOpen.contract} onToggle={toggleSection}>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  {client.contract_start_date && <Detail label="Start" value={new Date(client.contract_start_date).toLocaleDateString()} />}
                  {client.contract_end_date && <Detail label="End" value={new Date(client.contract_end_date).toLocaleDateString()} />}
                  {daysLeft !== null && (
                    <div>
                      <p className="text-[10px] text-muted-foreground">Days Left</p>
                      <p className={`text-sm font-bold ${daysLeft <= 7 ? "text-destructive" : daysLeft <= 30 ? "text-warning" : "text-primary"}`}>{daysLeft}</p>
                    </div>
                  )}
                  {client.payment_mode && <Detail label="Payment" value={client.payment_mode} />}
                  {client.contract_offer_amount > 0 && <Detail label="Amount" value={`₹${client.contract_offer_amount.toLocaleString()}`} />}
                </div>
              </CollapsibleSection>
            )}

            {/* Contracts */}
            <CollapsibleSection title="📋 Contracts" sectionKey="contracts" open={sectionsOpen.contracts} onToggle={toggleSection}>
              <ContractsList clientId={client.id} />
            </CollapsibleSection>

            {/* Assignments */}
            {client.enrolled_status === "enrolled" && (
              <CollapsibleSection title="👤 Assignments" sectionKey="assignments" open={sectionsOpen.assignments} onToggle={toggleSection}>
                <AssignmentManager entityType="client" entityId={client.id} />
              </CollapsibleSection>
            )}

            {/* Profiles received via share */}
            <CollapsibleSection title="📤 Profiles Received" sectionKey="shares" open={sectionsOpen.shares ?? true} onToggle={toggleSection}>
              <ShareHistoryPanel scope="client" entityId={client.id} />
            </CollapsibleSection>
          </div>


          {/* Right column */}
          <div className="space-y-2">
            {/* Replacements */}
            <Card>
              <CardContent className="p-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5">
                    <RefreshCw className="h-3.5 w-3.5 text-primary" />
                    <h3 className="text-xs font-semibold text-foreground">Replacements</h3>
                  </div>
                  <Link to="/replacements">
                    <Button variant="ghost" size="sm" className="h-5 px-1.5 text-[10px]">View All</Button>
                  </Link>
                </div>
                {replacementRequests.filter(r => r.status !== "closed").length > 0 ? (
                  <div className="space-y-1 mb-2">
                    {replacementRequests.filter(r => r.status !== "closed").map(r => (
                      <div key={r.id} className="rounded border border-border p-1.5 text-[11px]">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-foreground">{r.reason}</span>
                          <Badge variant={r.priority === "urgent" ? "destructive" : "secondary"} className="text-[9px] h-4">
                            {r.status?.replace(/_/g, " ")}
                          </Badge>
                        </div>
                        <div className="text-muted-foreground">
                          {r.current_maid_id && maidNames[r.current_maid_id] && <>Current: {maidNames[r.current_maid_id]}</>}
                          {r.new_maid_id && maidNames[r.new_maid_id] && <> → {maidNames[r.new_maid_id]}</>}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[10px] text-muted-foreground mb-2">No active requests</p>
                )}
                <div className="grid grid-cols-2 gap-2 text-center">
                  <div className="rounded border border-border p-1.5">
                    <div className="text-sm font-bold text-foreground">{replacementHistory.length}</div>
                    <div className="text-[9px] text-muted-foreground">Total</div>
                  </div>
                  <div className="rounded border border-border p-1.5">
                    <div className="text-sm font-bold text-foreground">{replacementRequests.filter(r => r.status !== "closed").length}</div>
                    <div className="text-[9px] text-muted-foreground">Active</div>
                  </div>
                </div>
                {replacementHistory.length > 0 && (
                  <div className="mt-2 space-y-1">
                    {replacementHistory.slice(0, 3).map(r => (
                      <div key={r.id} className="text-[11px] rounded border border-border px-1.5 py-1">
                        <div className="flex justify-between">
                          <span>{maidNames[r.old_maid_id] || "—"} → {maidNames[r.new_maid_id] || "—"}</span>
                          <span className="text-muted-foreground">{r.replacement_date ? format(new Date(r.replacement_date), "dd MMM yy") : "—"}</span>
                        </div>
                        {r.reason && <div className="text-muted-foreground">Reason: {r.reason}</div>}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Replacement Tracker */}
            {client.enrolled_status === "enrolled" && (
              <CollapsibleSection title="🔄 Replacement Tracker" sectionKey="replacementTracker" open={sectionsOpen.replacementTracker} onToggle={toggleSection}>
                <ReplacementTracker clientId={client.id} maxReplacements={client.max_replacements || 3} />
              </CollapsibleSection>
            )}

            {/* Pipeline */}
            <CollapsibleSection title="📊 Profile Activity" sectionKey="pipeline" open={sectionsOpen.pipeline} onToggle={toggleSection}>
              <SharePipelineView entityType="client" entityId={client.id} />
            </CollapsibleSection>

            {/* Revenue */}
            <CollapsibleSection title="💰 Revenue" sectionKey="revenue" open={sectionsOpen.revenue} onToggle={toggleSection}>
              <RevenueTracker entityType="client" entityId={client.id} />
            </CollapsibleSection>
          </div>
        </div>

        {/* History at very bottom, paginated. */}
        {showHistory && (
          <div className="mt-4 pb-6">
            <ChangeLogPanel entityType="client" entityId={client.id} title={`Change History — ${client.client_name}`} />
          </div>
        )}
      </div>


      <DeleteConfirmDialog open={deleteOpen} onClose={() => setDeleteOpen(false)} onConfirm={deleteClient} entityName={client.client_name} entityType="client" />
      <BlacklistDialog
        open={blacklistOpen}
        onClose={() => setBlacklistOpen(false)}
        entityType="client"
        entityId={client.id}
        entityName={client.client_name}
        isBlacklisted={!!client.is_blacklisted}
        onUpdated={(bl) => setClient({ ...client, is_blacklisted: bl })}
      />
      <BlacklistWarningDialog
        open={blacklistWarningOpen}
        onClose={() => setBlacklistWarningOpen(false)}
        entityName={client.client_name}
        reason={client.blacklist_reason}
        notes={client.blacklist_notes}
        blacklistedAt={client.blacklisted_at}
        blacklistedBy={client.blacklisted_by}
      />
      {contractPickerOpen && (
        <ContractTriggerPicker
          open={contractPickerOpen}
          onClose={() => setContractPickerOpen(false)}
          clientId={client.id}
          onCreated={() => {
            // Refresh contracts list
            supabase
              .from("contracts")
              .select("id, maid_id, status, replacements_used, replacements_allowed, start_date, end_date")
              .eq("client_id", client.id)
              .then(({ data }) => setClientContracts(data || []));
            toast({ title: "Contract created ✅" });
          }}
        />
      )}
    </AppLayout>
  );
}

function CollapsibleSection({ title, sectionKey, open, onToggle, children }: { title: string; sectionKey: string; open: boolean; onToggle: (key: string) => void; children: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="p-3">
        <button className="w-full flex items-center justify-between" onClick={() => onToggle(sectionKey)}>
          <h3 className="text-xs font-semibold text-foreground">{title}</h3>
          {open ? <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />}
        </button>
        {open && <div className="mt-2">{children}</div>}
      </CardContent>
    </Card>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] text-muted-foreground">{label}</p>
      <p className="text-xs font-medium text-foreground">{value}</p>
    </div>
  );
}
