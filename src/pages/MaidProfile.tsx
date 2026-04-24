import { useParams, Link, useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { format, differenceInDays } from "date-fns";
import AppLayout from "@/components/layout/AppLayout";
import { toast as sonnerToast } from "sonner";
import { SERVICE_LABELS, SERVICE_ICONS, ServiceType, MaidProfile as MaidProfileType, MaidStatus } from "@/types/maid";
import { SERVICE_SKILLS } from "@/data/serviceSkills";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { generateMaidPDF, DEFAULT_TEMPLATE, ProfileTemplate } from "@/lib/pdfProfile";
import { ArrowLeft, Phone, FileText, MapPin, Clock, IndianRupee, Star, CheckCircle2, Circle, Loader2, Edit, Trash2, Copy, Share2, MessageCircle, History, RefreshCw, ShieldBan, Eye, Download, Image as ImageIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { logActivity } from "@/lib/activityLogger";
import ProfileCompletionBar from "@/components/ProfileCompletionBar";
import { getMaidCompletion } from "@/lib/profileCompletion";
import { getMaidShareText, getWhatsAppShareLink, getWhatsAppLink } from "@/lib/whatsappUtils";
import ChangeLogViewer from "@/components/ChangeLogViewer";
import DeleteConfirmDialog from "@/components/DeleteConfirmDialog";
import RevenueTracker from "@/components/RevenueTracker";
import AssignmentManager from "@/components/shared/AssignmentManager";
import SharePipelineView from "@/components/shared/SharePipelineView";
import ShareWithClientDialog from "@/components/shared/ShareWithClientDialog";
import BlacklistDialog from "@/components/shared/BlacklistDialog";
import BlacklistWarningDialog from "@/components/shared/BlacklistWarningDialog";

import { useTheme } from "@/components/ThemeProvider";
import { useUserRole } from "@/hooks/useUserRole";

export default function MaidProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [maid, setMaid] = useState<MaidProfileType | null>(null);
  const [loading, setLoading] = useState(true);
  const [logOpen, setLogOpen] = useState(false);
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
  const skills = (maid.skills || {}) as Record<string, string[]>;
  const documents = (maid.documents || []) as any[];
  const languages = (maid.languages || []) as string[];
  const cookDetails = maid.cook_details as any;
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
      <div className="mx-auto max-w-3xl">
        <div className="mb-4 flex items-center gap-2 flex-wrap">
          <Link to="/maids"><Button variant="ghost" size="sm"><ArrowLeft className="mr-1 h-4 w-4" /> Back</Button></Link>
          <div className="flex-1" />
          <Select value={maid.status} onValueChange={(v) => updateStatus(v as MaidStatus)}>
            <SelectTrigger className="w-[130px] h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="active">✅ Active</SelectItem>
              <SelectItem value="inactive">⛔ Inactive</SelectItem>
              <SelectItem value="on_hold">⏸️ On Hold</SelectItem>
            </SelectContent>
          </Select>
          <Button size="sm" variant="outline" onClick={() => navigate(`/maid/${id}/edit`)}>
            <Edit className="mr-1 h-3 w-3" /> Edit
          </Button>
          <Button size="sm" variant="outline" onClick={() => setLogOpen(true)}>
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

        <Card className="mb-4 overflow-hidden">
          <div className="bg-gradient-to-r from-primary/10 to-primary/5 p-6">
            <div className="flex gap-5">
              <div className="flex h-28 w-28 shrink-0 items-center justify-center rounded-xl bg-primary/20 text-4xl font-bold text-primary">
                {maid.photo_url ? (
                  <img src={maid.photo_url} alt={maid.name} className="h-full w-full rounded-xl object-cover" />
                ) : (
                  maid.name.charAt(0)
                )}
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-2xl font-bold text-foreground">{maid.name}</h1>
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
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {services.map((s) => (
                    <Badge key={s} className="text-xs">{SERVICE_ICONS[s]} {SERVICE_LABELS[s]}</Badge>
                  ))}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
                  <InfoRow icon={<MapPin className="h-3.5 w-3.5" />} label="Location" value={maid.work_area} />
                  <InfoRow icon={<Clock className="h-3.5 w-3.5" />} label="Hours" value={maid.work_hours === "24" ? "24 Hrs (Live-in)" : `${maid.work_hours} Hrs`} />
                  <InfoRow icon={<IndianRupee className="h-3.5 w-3.5" />} label="Salary" value={maid.salary_expectation ? `₹${maid.salary_expectation.toLocaleString()}` : "—"} />
                  <InfoRow icon={<Star className="h-3.5 w-3.5" />} label="Experience" value={maid.experience_years ? `${maid.experience_years} years` : "—"} />
                </div>
              </div>
            </div>
            <div className="mt-4">
              <ProfileCompletionBar percentage={completion.percentage} missing={completion.missing} />
            </div>
          </div>

          <CardContent className="p-4">
            <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
              <Detail label="Phone" value={maid.phone} />
              {maid.alt_phone && <Detail label="Alt Phone" value={maid.alt_phone} />}
              {maid.age && <Detail label="Age" value={`${maid.age} years`} />}
              <Detail label="Gender" value={maid.gender.charAt(0).toUpperCase() + maid.gender.slice(1)} />
              {maid.religion && <Detail label="Religion" value={maid.religion} />}
              {(maid as any).community && <Detail label="Community" value={(maid as any).community} />}
              {languages.length > 0 && <Detail label="Languages" value={languages.join(", ")} />}
              <Detail label="Work Type" value={maid.work_type.replace("_", " ").replace(/\b\w/g, (c) => c.toUpperCase())} />
              <Detail label="Current Address" value={maid.current_address} />
              {maid.native_place && <Detail label="Native Place" value={maid.native_place} />}
              {maid.lead_source && <Detail label="Lead Source" value={maid.lead_source.replace("_", " ").replace(/\b\w/g, (c) => c.toUpperCase())} />}
              {(maid as any).email && <Detail label="Email" value={(maid as any).email} />}
              {(maid as any).aadhaar_number && <Detail label="Aadhaar" value={(maid as any).aadhaar_number} />}
            </div>

            {documents.length > 0 && (
              <div className="mt-3">
                <p className="text-xs font-semibold text-muted-foreground mb-1">Documents</p>
                <div className="flex flex-wrap gap-1.5">
                  {documents.map((doc: any, i: number) => (
                    <a key={i} href={doc.url} target="_blank" rel="noopener noreferrer">
                      <Badge variant="outline" className="text-[10px] gap-1 cursor-pointer hover:bg-muted">
                        <CheckCircle2 className="h-3 w-3 text-green-500" /> {doc.name || doc.type}
                      </Badge>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {services.map((service) => {
          const allSkills = SERVICE_SKILLS[service] || [];
          const maidSkills: string[] = skills[service] || [];

          return (
            <Card key={service} className="mb-3">
              <CardContent className="p-4">
                <h3 className="mb-3 text-sm font-semibold text-primary">Can help in {SERVICE_LABELS[service]}</h3>
                <div className="grid grid-cols-2 gap-2">
                  {allSkills.map((skill) => {
                    const has = maidSkills.includes(skill);
                    return (
                      <div key={skill} className={`flex items-center gap-1.5 text-xs ${has ? "text-foreground" : "text-muted-foreground/50"}`}>
                        {has ? <CheckCircle2 className="h-3.5 w-3.5 text-green-500" /> : <Circle className="h-3.5 w-3.5" />}
                        {skill}
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          );
        })}

        {cookDetails && (
          <Card className="mb-3">
            <CardContent className="p-4">
              <h3 className="mb-2 text-sm font-semibold text-primary">Cooking Details</h3>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <Detail label="Diet Type" value={cookDetails.diet_type === "both" ? "Veg & Non-Veg" : cookDetails.diet_type === "veg" ? "Vegetarian" : "Non-Vegetarian"} />
                <Detail label="Cuisines" value={(cookDetails.cuisines || []).join(", ")} />
                {cookDetails.best_dishes && <Detail label="Best Dishes" value={cookDetails.best_dishes} />}
              </div>
            </CardContent>
          </Card>
        )}

        <Card className="mb-3">
          <CardContent className="p-4">
            <h3 className="mb-2 text-sm font-semibold text-primary">Performance</h3>
            <div className="grid grid-cols-3 gap-4 text-center">
              <div>
                <p className="text-2xl font-bold text-foreground">{maid.times_shared}</p>
                <p className="text-[10px] text-muted-foreground">Times Shared</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{maid.times_shortlisted}</p>
                <p className="text-[10px] text-muted-foreground">Shortlisted</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{maid.times_hired}</p>
                <p className="text-[10px] text-muted-foreground">Hired</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Replacement History — past only */}
        {replacementData.length > 0 && (
          <Card className="mb-3">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-3">
                <RefreshCw className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold text-foreground">Replacement History</h3>
              </div>
              <div className="space-y-2">
                {replacementData.map((r, i) => {
                  const startDate = r.replacement_date || r.created_at;
                  const endDate = r.end_date || r.created_at;
                  const daysWorked = startDate && endDate
                    ? differenceInDays(new Date(endDate), new Date(startDate))
                    : null;

                  return (
                    <div key={r.id + i} className="rounded-md border border-border p-2.5 text-xs">
                      <div className="font-medium text-foreground">
                        {clientNames[r.client_id] || "Unknown Client"}
                      </div>
                      <div className="text-muted-foreground mt-1 space-y-0.5">
                        <div className="flex flex-wrap gap-x-3">
                          <span>📅 {startDate ? format(new Date(startDate), "dd MMM yyyy") : "—"} → {endDate ? format(new Date(endDate), "dd MMM yyyy") : "—"}</span>
                          {daysWorked !== null && daysWorked > 0 && (
                            <span className="text-foreground font-medium">({daysWorked} days)</span>
                          )}
                        </div>
                        {r.reason && (
                          <div>Reason: <span className="text-foreground">{r.reason}</span></div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Current Assignment */}
        <Card className="mb-3">
          <CardContent className="p-4">
            <AssignmentManager entityType="maid" entityId={maid.id} />
          </CardContent>
        </Card>

        {/* Profile Activity */}
        <Card className="mb-3">
          <CardContent className="p-4">
            <SharePipelineView entityType="maid" entityId={maid.id} />
          </CardContent>
        </Card>

        {/* Revenue (Admin Only) */}
        <Card className="mb-3">
          <CardContent className="p-4">
            <RevenueTracker entityType="maid" entityId={maid.id} />
          </CardContent>
        </Card>

        <div className="flex gap-3 pb-6">
          <Button variant="outline" className="flex-1" onClick={callCompany}>
            <Phone className="mr-1 h-4 w-4" /> Call Kaamvali
          </Button>
          <Button className="flex-1" onClick={whatsappHire}>
            <MessageCircle className="mr-1 h-4 w-4" /> Hire via WhatsApp
          </Button>
        </div>
      </div>

      
      {maid && <ChangeLogViewer entityType="maid" entityId={maid.id} entityName={maid.name} open={logOpen} onClose={() => setLogOpen(false)} />}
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
