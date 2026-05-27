import { useParams, Link, useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { format, differenceInDays } from "date-fns";
import AppLayout from "@/components/layout/AppLayout";
import { toast as sonnerToast } from "sonner";
import { SERVICE_LABELS, ServiceType, MaidProfile as MaidProfileType, MaidStatus } from "@/types/maid";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { generateMaidPDF, DEFAULT_TEMPLATE, ProfileTemplate } from "@/lib/pdfProfile";
import { ArrowLeft, Phone, FileText, Loader2, Trash2, Copy, Share2, MessageCircle, History, RefreshCw, ShieldBan } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { logActivity } from "@/lib/activityLogger";
import ProfileCompletionBar from "@/components/ProfileCompletionBar";
import { getMaidCompletion } from "@/lib/profileCompletion";
import { getMaidShareText, getWhatsAppShareLink, getWhatsAppLink } from "@/lib/whatsappUtils";
import ChangeLogPanel from "@/components/ChangeLogPanel";
import DeleteConfirmDialog from "@/components/DeleteConfirmDialog";
import RevenueTracker from "@/components/RevenueTracker";
import AssignmentManager from "@/components/shared/AssignmentManager";
import SharePipelineView from "@/components/shared/SharePipelineView";
import ShareWithClientDialog from "@/components/shared/ShareWithClientDialog";
import ShareHistoryPanel from "@/components/shared/ShareHistoryPanel";
import BlacklistDialog from "@/components/shared/BlacklistDialog";
import BlacklistWarningDialog from "@/components/shared/BlacklistWarningDialog";
import DynamicProfile from "@/components/profile/DynamicProfile";
import SectionEditor from "@/components/edit/SectionEditor";
import MaidContactsCard from "@/components/edit/MaidContactsCard";
import AvailabilityTimeline from "@/components/edit/AvailabilityTimeline";
import AvailabilityCard from "@/components/edit/AvailabilityCard";
import ProfileTabsShell from "@/components/profile/ProfileTabsShell";

import { useTheme } from "@/components/ThemeProvider";
import { useUserRole } from "@/hooks/useUserRole";

export default function MaidProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [maid, setMaid] = useState<MaidProfileType | null>(null);
  const [loading, setLoading] = useState(true);
  const [showHistory, setShowHistory] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [blacklistOpen, setBlacklistOpen] = useState(false);
  const [blacklistWarningOpen, setBlacklistWarningOpen] = useState(false);
  const [replacementData, setReplacementData] = useState<any[]>([]);
  const [clientNames, setClientNames] = useState<Record<string, string>>({});
  const { toast } = useToast();
  const { companyPhone } = useTheme();
  const { role, isAdmin, canDownloadDocs } = useUserRole();

  useEffect(() => {
    const fetchMaid = async () => {
      const [{ data }, { data: asNew }, { data: asOld }] = await Promise.all([
        supabase.from("maids").select("*").eq("id", id!).maybeSingle(),
        supabase.from("client_replacements").select("*").eq("new_maid_id", id!).order("created_at", { ascending: false }),
        supabase.from("client_replacements").select("*").eq("old_maid_id", id!).order("created_at", { ascending: false }),
      ]);
      if (data) {
        setMaid(data as unknown as MaidProfileType);
        // Show blacklist warning on open
        if ((data as any).is_blacklisted) setBlacklistWarningOpen(true);
      }
      const allRepl = [...(asNew || []).map((r: any) => ({ ...r, _role: "assigned_as_replacement" })), ...(asOld || []).map((r: any) => ({ ...r, _role: "removed" }))];
      allRepl.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      setReplacementData(allRepl);
      const clientIds = new Set<string>();
      allRepl.forEach((r: any) => { if (r.client_id) clientIds.add(r.client_id); });
      if (clientIds.size > 0) {
        const { data: cls } = await supabase.from("clients").select("id, client_name").in("id", Array.from(clientIds));
        if (cls) setClientNames(Object.fromEntries(cls.map((c: any) => [c.id, c.client_name])));
      }
      setLoading(false);
    };
    fetchMaid();
  }, [id]);

  const getTemplate = (): ProfileTemplate => {
    const saved = localStorage.getItem("profile_template");
    return saved ? JSON.parse(saved) : DEFAULT_TEMPLATE;
  };

  const updateStatus = async (status: MaidStatus) => {
    const { error } = await supabase.from("maids").update({ status }).eq("id", id!);
    if (!error) {
      setMaid((prev) => prev ? { ...prev, status } : prev);
      logActivity("maid_edited", `Changed status to ${status}`, "maid", id);
      toast({ title: "Status Updated", description: `Maid status changed to ${status}` });
    }
  };

  const deleteMaid = async () => {
    const { error } = await supabase.from("maids").update({ deleted_at: new Date().toISOString() }).eq("id", id!);
    if (!error) {
      logActivity("record_deleted", `Soft-deleted ${maid?.name}`, "maid", id);
      toast({ title: "Maid Moved to Trash", description: "Can be restored within 90 days from Trash Bin." });
      navigate("/maids");
    }
  };

  if (loading) return <AppLayout><div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div></AppLayout>;

  if (!maid) {
    return (
      <AppLayout>
        <div className="flex flex-col items-center justify-center py-20">
          <p className="text-lg text-muted-foreground">Maid profile not found</p>
          <Link to="/maids"><Button variant="outline" className="mt-4">Back to Directory</Button></Link>
        </div>
      </AppLayout>
    );
  }

  const services = (maid.services || []) as ServiceType[];
  const completion = getMaidCompletion(maid);


  const shareUrl = `${window.location.origin}/share/maid/${maid.id}`;

  const copyShareLink = () => {
    setShareDialogOpen(true);
  };

  const shareWhatsApp = () => {
    const shareText = getMaidShareText(maid) + `\n\n🔗 ${window.location.origin}/share/maid/${maid.id}`;
    window.open(getWhatsAppShareLink(shareText), "_blank");
    logActivity("profile_shared", `Shared ${maid.name} via WhatsApp`, "maid", maid.id);
  };

  const callCompany = () => {
    if (companyPhone) window.open(`tel:${companyPhone}`);
  };

  const whatsappHire = () => {
    const svcList = services.map((s) => SERVICE_LABELS[s]).join(", ");
    const maidDisplayId = (maid as any).maid_id || maid.id.slice(0, 8);
    const msg = `Hi, I want to hire ${maid.name} for ${svcList}. Maid ID: ${maidDisplayId}`;
    if (companyPhone) window.open(getWhatsAppLink(companyPhone, msg), "_blank");
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-[110rem]">
        <div className="mb-4 flex items-center gap-2 flex-wrap">
          <Link to="/maids"><Button variant="ghost" size="sm"><ArrowLeft className="mr-1 h-4 w-4" /> Back</Button></Link>
          <div className="flex-1" />
          <Select value={maid.status} onValueChange={(v) => updateStatus(v as MaidStatus)}>
            <SelectTrigger className="w-[150px] h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="active">✅ Roster: Active</SelectItem>
              <SelectItem value="inactive">⛔ Roster: Inactive</SelectItem>
              <SelectItem value="on_hold">⏸️ Roster: On Hold</SelectItem>
            </SelectContent>
          </Select>
          {/* PHASE B — Legacy maid editor fully decommissioned. Inline canonical editing is the only path. */}
          <Button size="sm" variant={showHistory ? "default" : "outline"} onClick={() => setShowHistory((s) => !s)}>
            <History className="mr-1 h-3 w-3" /> History
          </Button>
          <Button size="sm" variant="outline" onClick={copyShareLink}>
            <Copy className="mr-1 h-3 w-3" /> Share
          </Button>
          <Button size="sm" variant="outline" onClick={shareWhatsApp}>
            <Share2 className="mr-1 h-3 w-3" /> WhatsApp
          </Button>
          <Button size="sm" variant="outline" onClick={() => generateMaidPDF(maid, getTemplate())}>
            <FileText className="mr-1 h-3 w-3" /> PDF
          </Button>
          <Button size="sm" variant={!(maid as any).is_blacklisted ? "outline" : "destructive"} onClick={() => setBlacklistOpen(true)}>
            <ShieldBan className="mr-1 h-3 w-3" /> {(maid as any).is_blacklisted ? "Blacklisted" : "Blacklist"}
          </Button>
          <Button size="sm" variant="destructive" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="h-3 w-3" />
          </Button>
        </div>

        {/* Status / ID badges row (preserved from old hero) */}
        <div className="mb-2 flex items-center gap-2 flex-wrap">
          {(maid as any).maid_id && (
            <Badge
              variant="outline"
              className="text-[10px] font-mono cursor-pointer hover:bg-muted"
              onClick={() => { navigator.clipboard.writeText((maid as any).maid_id); sonnerToast("Copied", { description: (maid as any).maid_id }); }}
            >
              {(maid as any).maid_id} 📋
            </Badge>
          )}
          <Badge variant={maid.status === "active" ? "default" : maid.status === "on_hold" ? "secondary" : "destructive"}>{maid.status}</Badge>
          {(maid as any).is_blacklisted && (
            <Badge variant="destructive" className="gap-1"><ShieldBan className="h-3 w-3" /> 🚫 Blacklisted</Badge>
          )}
        </div>

        {/* Profile completion (just below hero/badges) */}
        <Card className="mb-3">
          <CardContent className="p-4">
            <ProfileCompletionBar percentage={completion.percentage} missing={completion.missing} />
          </CardContent>
        </Card>

        {/* Horizontal tabbed layout — Hero + 8/4 split (tabs + right rail). */}
        <ProfileTabsShell
          hero={
            <DynamicProfile
              entity={maid}
              entityType="maid"
              viewer="internal"
              canDownloadDocs={canDownloadDocs}
              excludeSections={["identity", "work", "address", "lead", "ops", "skills", "documents"]}
            />
          }
          defaultTab="overview"
          tabs={[
            {
              key: "overview",
              label: "Overview",
              content: (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-2">
                  <SectionEditor entity="maid" sectionKey="identity" recordId={maid.id} record={maid as any} onSaved={(next) => setMaid(next as any)} />
                  <SectionEditor entity="maid" sectionKey="address" recordId={maid.id} record={maid as any} onSaved={(next) => setMaid(next as any)} />
                  <SectionEditor entity="maid" sectionKey="lead" recordId={maid.id} record={maid as any} onSaved={(next) => setMaid(next as any)} />
                  <SectionEditor entity="maid" sectionKey="ops" recordId={maid.id} record={maid as any} onSaved={(next) => setMaid(next as any)} />
                </div>
              ),
            },
            {
              key: "work",
              label: "Work",
              content: (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-2">
                  <SectionEditor entity="maid" sectionKey="work" recordId={maid.id} record={maid as any} onSaved={(next) => setMaid(next as any)} />
                </div>
              ),
            },
            {
              key: "skills",
              label: "Skills & Docs",
              content: (
                <DynamicProfile
                  entity={maid}
                  entityType="maid"
                  viewer="internal"
                  canDownloadDocs={canDownloadDocs}
                  excludeSections={["identity", "work", "address", "lead", "ops"]}
                />
              ),
            },
            {
              key: "contacts",
              label: "Contacts",
              content: <MaidContactsCard maidId={maid.id} maidName={maid.name} maidPhone={maid.phone} />,
            },
            {
              key: "activity",
              label: "Activity",
              content: (
                <div className="space-y-2">
                  <Card><CardContent className="p-4"><AssignmentManager entityType="maid" entityId={maid.id} /></CardContent></Card>
                  <Card><CardContent className="p-4 space-y-2"><h3 className="text-sm font-semibold">Shared With</h3><ShareHistoryPanel scope="maid" entityId={maid.id} /></CardContent></Card>
                  <Card><CardContent className="p-4"><SharePipelineView entityType="maid" entityId={maid.id} /></CardContent></Card>
                  {replacementData.length > 0 && (
                    <Card>
                      <CardContent className="p-4">
                        <div className="flex items-center gap-2 mb-3">
                          <RefreshCw className="h-4 w-4 text-primary" />
                          <h3 className="text-sm font-semibold text-foreground">Replacement History</h3>
                        </div>
                        <div className="space-y-2">
                          {replacementData.map((r, i) => {
                            const startDate = r.replacement_date || r.created_at;
                            const endDate = r.end_date || r.created_at;
                            const daysWorked = startDate && endDate ? differenceInDays(new Date(endDate), new Date(startDate)) : null;
                            return (
                              <div key={r.id + i} className="rounded-md border border-border p-2.5 text-xs">
                                <div className="font-medium text-foreground">{clientNames[r.client_id] || "Unknown Client"}</div>
                                <div className="text-muted-foreground mt-1 space-y-0.5">
                                  <div className="flex flex-wrap gap-x-3">
                                    <span>📅 {startDate ? format(new Date(startDate), "dd MMM yyyy") : "—"} → {endDate ? format(new Date(endDate), "dd MMM yyyy") : "—"}</span>
                                    {daysWorked !== null && daysWorked > 0 && <span className="text-foreground font-medium">({daysWorked} days)</span>}
                                  </div>
                                  {r.reason && <div>Reason: <span className="text-foreground">{r.reason}</span></div>}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </CardContent>
                    </Card>
                  )}
                  <Card><CardContent className="p-4"><RevenueTracker entityType="maid" entityId={maid.id} /></CardContent></Card>
                </div>
              ),
            },
          ]}
          rail={[
            <AvailabilityCard
              key="avail"
              maidId={maid.id}
              maidName={maid.name}
              record={maid as any}
              onSaved={(next) => setMaid((prev) => prev ? { ...prev, ...next } as any : prev)}
            />,
            <div key="perf" className="space-y-2">
              <h3 className="text-[11px] font-semibold text-primary uppercase tracking-wide">Performance</h3>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div><p className="text-xl font-bold">{maid.times_shared}</p><p className="text-[10px] text-muted-foreground">Shared</p></div>
                <div><p className="text-xl font-bold">{maid.times_shortlisted}</p><p className="text-[10px] text-muted-foreground">Shortlisted</p></div>
                <div><p className="text-xl font-bold">{maid.times_hired}</p><p className="text-[10px] text-muted-foreground">Hired</p></div>
              </div>
            </div>,
            <AvailabilityTimeline key="timeline" maidId={maid.id} />,
            <div key="actions" className="flex gap-2">
              <Button variant="outline" size="sm" className="flex-1" onClick={callCompany}>
                <Phone className="mr-1 h-3.5 w-3.5" /> Call
              </Button>
              <Button size="sm" className="flex-1" onClick={whatsappHire}>
                <MessageCircle className="mr-1 h-3.5 w-3.5" /> Hire
              </Button>
            </div>,
          ]}
          footer={
            showHistory ? (
              <div className="pb-6 pt-2">
                <ChangeLogPanel entityType="maid" entityId={maid.id} title={`Change History — ${maid.name}`} />
              </div>
            ) : null
          }
        />
      </div>

      
      {/* History panel moved inline below — see render above */}
      {maid && <DeleteConfirmDialog open={deleteOpen} onClose={() => setDeleteOpen(false)} onConfirm={deleteMaid} entityName={maid.name} entityType="maid" />}
      {maid && <ShareWithClientDialog open={shareDialogOpen} onClose={() => setShareDialogOpen(false)} maidId={maid.id} maidName={maid.name} shareUrl={shareUrl} />}
      {maid && (
        <BlacklistDialog
          open={blacklistOpen}
          onClose={() => setBlacklistOpen(false)}
          entityType="maid"
          entityId={maid.id}
          entityName={maid.name}
          isBlacklisted={!!(maid as any).is_blacklisted}
          onUpdated={(bl) => setMaid((prev) => prev ? { ...prev, is_blacklisted: bl } as any : prev)}
        />
      )}
      {maid && (
        <BlacklistWarningDialog
          open={blacklistWarningOpen}
          onClose={() => setBlacklistWarningOpen(false)}
          entityName={maid.name}
          reason={(maid as any).blacklist_reason}
          notes={(maid as any).blacklist_notes}
          blacklistedAt={(maid as any).blacklisted_at}
          blacklistedBy={(maid as any).blacklisted_by}
        />
      )}
    </AppLayout>
  );
}



