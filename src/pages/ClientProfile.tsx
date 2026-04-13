import { useParams, Link, useNavigate } from "react-router-dom";
import { useState, useEffect, useMemo } from "react";
import AppLayout from "@/components/layout/AppLayout";
import { SERVICE_LABELS, SERVICE_ICONS, ServiceType } from "@/types/maid";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Phone, MapPin, IndianRupee, Loader2, Edit, Trash2, MessageCircle, History, User, Calendar, Mail, ChevronDown, ChevronUp, Pencil, Check, X, Copy, RefreshCw } from "lucide-react";
import { toast as sonnerToast } from "sonner";
import { format, differenceInDays } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { logActivity } from "@/lib/activityLogger";
import ProfileCompletionBar from "@/components/ProfileCompletionBar";
import { getClientCompletion } from "@/lib/profileCompletion";
import ChangeLogViewer from "@/components/ChangeLogViewer";
import DeleteConfirmDialog from "@/components/DeleteConfirmDialog";
import RevenueTracker from "@/components/RevenueTracker";
import AssignmentManager from "@/components/shared/AssignmentManager";
import SharePipelineView from "@/components/shared/SharePipelineView";
import ClientRequirementsManager from "@/components/shared/ClientRequirementsManager";
import ReplacementTracker from "@/components/shared/ReplacementTracker";
import EditClientDialog from "@/components/EditClientDialog";
import ServiceSelector from "@/components/shared/ServiceSelector";
import ContractsList from "@/components/shared/ContractsList";
import { useServiceCategories } from "@/hooks/useServiceCategories";

export default function ClientProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [client, setClient] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [logOpen, setLogOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [pipelineStages, setPipelineStages] = useState<any[]>([]); // kept for EditClientDialog
  const [editingServices, setEditingServices] = useState(false);
  const [tempServices, setTempServices] = useState<string[]>([]);
  const [reqExpanded, setReqExpanded] = useState(true);
  const [replacementRequests, setReplacementRequests] = useState<any[]>([]);
  const [replacementHistory, setReplacementHistory] = useState<any[]>([]);
  const [clientContracts, setClientContracts] = useState<any[]>([]);
  const [maidNames, setMaidNames] = useState<Record<string, string>>({});
  const { toast } = useToast();
  const { labelMap, iconMap } = useServiceCategories();

  useEffect(() => {
    const fetch = async () => {
      const [{ data: c }, { data: ps }, { data: rr }, { data: rh }, { data: ct }] = await Promise.all([
        supabase.from("clients").select("*").eq("id", id!).maybeSingle(),
        supabase.from("pipeline_stages").select("*").order("sort_order"),
        supabase.from("replacement_requests").select("*").eq("client_id", id!).order("created_at", { ascending: false }),
        supabase.from("client_replacements").select("*").eq("client_id", id!).order("created_at", { ascending: false }),
        supabase.from("contracts").select("id, maid_id, status, replacements_used, replacements_allowed, start_date, end_date").eq("client_id", id!),
      ]);
      if (c) setClient(c);
      if (ps) setPipelineStages(ps);
      setReplacementRequests(rr || []);
      setReplacementHistory(rh || []);
      setClientContracts(ct || []);
      // Fetch maid names for replacements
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

  if (loading) return <AppLayout><div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div></AppLayout>;

  if (!client) {
    return (
      <AppLayout>
        <div className="flex flex-col items-center justify-center py-20">
          <p className="text-lg text-muted-foreground">Client not found</p>
          <Link to="/clients"><Button variant="outline" className="mt-4">Back to Clients</Button></Link>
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
      <div className="mx-auto max-w-3xl">
        {/* Top bar */}
        <div className="mb-4 flex items-center gap-2 flex-wrap">
          <Link to="/clients"><Button variant="ghost" size="sm"><ArrowLeft className="mr-1 h-4 w-4" /> Back</Button></Link>
          <div className="flex-1" />
          <Button size="sm" variant="outline" onClick={() => setEditOpen(true)}>
            <Edit className="mr-1 h-3 w-3" /> Edit
          </Button>
          <Button size="sm" variant="outline" onClick={() => setLogOpen(true)}>
            <History className="mr-1 h-3 w-3" /> History
          </Button>
          <Button size="sm" variant="destructive" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="h-3 w-3" />
          </Button>
        </div>

        {/* Header card */}
        <Card className="mb-4 overflow-hidden">
          <div className="bg-gradient-to-r from-primary/10 to-primary/5 p-6">
            <div className="flex gap-5">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-primary/20 text-3xl font-bold text-primary">
                {client.client_name.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-2xl font-bold text-foreground">{client.client_name}</h1>
                  {client.client_id && (
                    <Badge
                      variant="outline"
                      className="text-[10px] font-mono cursor-pointer hover:bg-muted"
                      onClick={() => { navigator.clipboard.writeText(client.client_id); sonnerToast("Copied", { description: client.client_id }); }}
                    >
                      {client.client_id} 📋
                    </Badge>
                  )}
                  <Badge variant={client.status === "open" ? "default" : "secondary"}>{client.status}</Badge>
                  {client.pipeline_stage && <Badge variant="outline" className="text-[10px]">{client.pipeline_stage}</Badge>}
                  {client.enrolled_status === "enrolled" && <Badge className="bg-primary/10 text-primary text-[10px]">📄 Enrolled</Badge>}
                </div>
                <div className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
                  <InfoRow icon={<Phone className="h-3.5 w-3.5" />} label="Phone" value={client.phone} />
                  <InfoRow icon={<MapPin className="h-3.5 w-3.5" />} label="Location" value={client.location || "—"} />
                  <InfoRow icon={<IndianRupee className="h-3.5 w-3.5" />} label="Budget" value={`₹${(client.budget_min / 1000).toFixed(0)}-${(client.budget_max / 1000).toFixed(0)}K`} />
                  {client.email && <InfoRow icon={<Mail className="h-3.5 w-3.5" />} label="Email" value={client.email} />}
                  <InfoRow icon={<User className="h-3.5 w-3.5" />} label="Assigned To" value={client.assigned_to || "Unassigned"} />
                </div>
              </div>
            </div>
            <div className="mt-4">
              <ProfileCompletionBar percentage={completion.percentage} missing={completion.missing} />
            </div>
          </div>

          <CardContent className="p-4 space-y-4">
            {/* Services Needed — read-only badges with edit toggle */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold text-muted-foreground">Services Needed</p>
                {!editingServices ? (
                  <Button variant="ghost" size="sm" className="h-6 px-2 text-[10px]" onClick={() => { setEditingServices(true); setTempServices([...services]); }}>
                    <Pencil className="h-3 w-3 mr-1" /> Edit
                  </Button>
                ) : (
                  <div className="flex gap-1">
                    <Button variant="ghost" size="sm" className="h-6 px-2 text-[10px]" onClick={saveServices}><Check className="h-3 w-3 mr-1" /> Save</Button>
                    <Button variant="ghost" size="sm" className="h-6 px-2 text-[10px]" onClick={() => setEditingServices(false)}><X className="h-3 w-3" /></Button>
                  </div>
                )}
              </div>
              {editingServices ? (
                <ServiceSelector selected={tempServices} onChange={setTempServices} variant="badges" />
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {services.length > 0 ? services.map((s) => (
                    <Badge key={s} className="text-xs">{iconMap[s]} {labelMap[s] || s}</Badge>
                  )) : (
                    <p className="text-xs text-muted-foreground">No services selected</p>
                  )}
                </div>
              )}
            </div>

            {/* Details grid */}
            <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
              <Detail label="Work Type" value={(client.work_type || "full_time").replace(/_/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase())} />
              <Detail label="Hours" value={`${client.hours_needed || 8} hrs`} />
              {client.timing && <Detail label="Timing" value={client.timing} />}
              {client.bhk && <Detail label="BHK" value={client.bhk} />}
              {client.num_persons && <Detail label="Family Size" value={`${client.num_persons} persons`} />}
              <Detail label="Lead Type" value={(client.lead_type || "unknown").replace(/_/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase())} />
              {client.lead_score > 0 && <Detail label="Lead Score" value={`${client.lead_score}/10`} />}
              {client.ready_to_pay_status && <Detail label="Ready to Pay" value={client.ready_to_pay_status.replace(/_/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase())} />}
              {client.date_of_birth && <Detail label="Birthday" value={new Date(client.date_of_birth).toLocaleDateString()} />}
              {client.marriage_anniversary && <Detail label="Anniversary" value={new Date(client.marriage_anniversary).toLocaleDateString()} />}
              {client.max_replacements && <Detail label="Max Replacements" value={`${client.replacements_used || 0}/${client.max_replacements}`} />}
            </div>
            {client.special_requirements && (
              <div>
                <p className="text-[10px] text-muted-foreground">Special Requirements</p>
                <p className="text-xs text-foreground">{client.special_requirements}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Contract Info (enrolled only) */}
        {client.enrolled_status === "enrolled" && (
          <Card className="mb-3">
            <CardContent className="p-4">
              <h3 className="text-sm font-semibold text-primary mb-3">📄 Contract</h3>
              <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                {client.contract_start_date && <Detail label="Start" value={new Date(client.contract_start_date).toLocaleDateString()} />}
                {client.contract_end_date && <Detail label="End" value={new Date(client.contract_end_date).toLocaleDateString()} />}
                {daysLeft !== null && (
                  <div>
                    <p className="text-[10px] text-muted-foreground">Days Left</p>
                    <p className={`text-lg font-bold ${daysLeft <= 7 ? "text-destructive" : daysLeft <= 30 ? "text-accent-foreground" : "text-primary"}`}>{daysLeft}</p>
                  </div>
                )}
                {client.payment_mode && <Detail label="Payment Mode" value={client.payment_mode} />}
                {client.contract_offer_amount > 0 && <Detail label="Contract Amount" value={`₹${client.contract_offer_amount.toLocaleString()}`} />}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Requirements — collapsible accordion */}
        <Card className="mb-3">
          <CardContent className="p-4">
            <button className="w-full flex items-center justify-between" onClick={() => setReqExpanded(!reqExpanded)}>
              <div className="flex items-center gap-2">
                <span className="text-lg">📌</span>
                <h3 className="text-sm font-semibold text-foreground">Requirements</h3>
              </div>
              {reqExpanded ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
            </button>
            {reqExpanded && (
              <div className="mt-3">
                <ClientRequirementsManager clientId={client.id} />
              </div>
            )}
          </CardContent>
        </Card>

        {/* Assignments (enrolled) */}
        {client.enrolled_status === "enrolled" && (
          <Card className="mb-3">
            <CardContent className="p-4">
              <AssignmentManager entityType="client" entityId={client.id} />
            </CardContent>
          </Card>
        )}

        {/* Replacement Tracker (enrolled) */}
        {client.enrolled_status === "enrolled" && (
          <Card className="mb-3">
            <CardContent className="p-4">
              <ReplacementTracker clientId={client.id} maxReplacements={client.max_replacements || 3} />
            </CardContent>
          </Card>
        )}

        {/* Replacements Section */}
        <Card className="mb-3">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <RefreshCw className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold text-foreground">Replacements</h3>
              </div>
              <Link to="/replacements">
                <Button variant="ghost" size="sm" className="h-6 px-2 text-[10px]">View All</Button>
              </Link>
            </div>
            {/* Active replacement */}
            {replacementRequests.filter(r => r.status !== "closed").length > 0 ? (
              <div className="space-y-2 mb-3">
                <p className="text-[10px] font-semibold text-muted-foreground">Active Requests</p>
                {replacementRequests.filter(r => r.status !== "closed").map(r => (
                  <div key={r.id} className="rounded-md border border-border p-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-foreground">{r.reason}</span>
                      <Badge variant={r.priority === "urgent" ? "destructive" : "secondary"} className="text-[10px]">
                        {r.status?.replace(/_/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase())}
                      </Badge>
                    </div>
                    <div className="text-muted-foreground mt-1">
                      {r.current_maid_id && maidNames[r.current_maid_id] && <>Current: {maidNames[r.current_maid_id]}</>}
                      {r.new_maid_id && maidNames[r.new_maid_id] && <> → New: {maidNames[r.new_maid_id]}</>}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground mb-3">No active replacement requests</p>
            )}
            {/* Stats */}
            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="rounded-md border border-border p-2">
                <div className="text-lg font-bold text-foreground">{replacementHistory.length}</div>
                <div className="text-[10px] text-muted-foreground">Total Replacements</div>
              </div>
              <div className="rounded-md border border-border p-2">
                <div className="text-lg font-bold text-foreground">{replacementRequests.filter(r => r.status !== "closed").length}</div>
                <div className="text-[10px] text-muted-foreground">Active Requests</div>
              </div>
            </div>
            {/* History */}
            {replacementHistory.length > 0 && (
              <div className="mt-3">
                <p className="text-[10px] font-semibold text-muted-foreground mb-1">History</p>
                <div className="space-y-1">
                  {replacementHistory.slice(0, 5).map(r => (
                    <div key={r.id} className="text-xs rounded-md border border-border px-2 py-1.5">
                      <div className="flex justify-between">
                        <span>{maidNames[r.old_maid_id] || "—"} → {maidNames[r.new_maid_id] || "—"}</span>
                        <span className="text-muted-foreground">{r.replacement_date ? format(new Date(r.replacement_date), "dd MMM yy") : "—"}</span>
                      </div>
                      {r.reason && <div className="text-muted-foreground">Reason: {r.reason}</div>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Contracts */}
        <Card className="mb-3">
          <CardContent className="p-4">
            <ContractsList clientId={client.id} />
          </CardContent>
        </Card>

        {/* Share Pipeline */}
        <Card className="mb-3">
          <CardContent className="p-4">
            <SharePipelineView entityType="client" entityId={client.id} />
          </CardContent>
        </Card>

        {/* Revenue */}
        <Card className="mb-3">
          <CardContent className="p-4">
            <RevenueTracker entityType="client" entityId={client.id} />
          </CardContent>
        </Card>

        {/* Action buttons */}
        <div className="flex gap-3 pb-6">
          <Button variant="outline" className="flex-1" onClick={() => window.open(`tel:${client.phone}`)}>
            <Phone className="mr-1 h-4 w-4" /> Call
          </Button>
          <Button className="flex-1" onClick={() => window.open(`https://wa.me/91${client.phone.replace(/\D/g, "")}`, "_blank")}>
            <MessageCircle className="mr-1 h-4 w-4" /> WhatsApp
          </Button>
        </div>
      </div>

      <ChangeLogViewer entityType="client" entityId={client.id} entityName={client.client_name} open={logOpen} onClose={() => setLogOpen(false)} />
      <DeleteConfirmDialog open={deleteOpen} onClose={() => setDeleteOpen(false)} onConfirm={deleteClient} entityName={client.client_name} entityType="client" />
      {editOpen && (
        <EditClientDialog
          client={client}
          open={editOpen}
          onClose={() => setEditOpen(false)}
          onSaved={(updated) => { setClient(updated); setEditOpen(false); }}
          pipelineStages={pipelineStages}
        />
      )}
    </AppLayout>
  );
}

function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-1.5 text-muted-foreground">
      {icon}
      <span className="text-xs">{label}:</span>
      <span className="text-xs font-medium text-foreground">{value}</span>
    </div>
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
