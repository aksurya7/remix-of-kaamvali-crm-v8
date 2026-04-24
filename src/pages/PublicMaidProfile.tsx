import { useParams } from "react-router-dom";
import { useState, useEffect } from "react";
import { SERVICE_LABELS, ServiceType } from "@/types/maid";
import { SERVICE_SKILLS } from "@/data/serviceSkills";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { MapPin, Clock, IndianRupee, Star, CheckCircle2, Loader2, Copy, Share2, Phone, MessageCircle, User, Briefcase, Globe, Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { getWhatsAppLink } from "@/lib/whatsappUtils";

interface PublicFields {
  name?: boolean;
  location?: boolean;
  skills?: boolean;
  salary?: boolean;
  photo?: boolean;
  experience?: boolean;
}

export default function PublicMaidProfile() {
  const { id } = useParams();
  const [maid, setMaid] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<any>(null);
  const { toast } = useToast();

  useEffect(() => {
    const load = async () => {
      const [{ data: m }, { data: s }] = await Promise.all([
        supabase.from("maids").select("*").eq("id", id!).maybeSingle(),
        supabase.from("company_settings").select("*").limit(1).maybeSingle(),
      ]);
      if (m) setMaid(m);
      if (s) setSettings(s);
      setLoading(false);
    };
    load();
  }, [id]);

  const copyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    toast({ title: "Link Copied!" });
  };

  const shareWhatsApp = () => {
    const url = encodeURIComponent(window.location.href);
    const text = encodeURIComponent(`Check out this profile: ${maid?.name}`);
    window.open(`https://wa.me/?text=${text}%20${url}`, "_blank");
  };

  if (loading) return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );

  if (!settings?.sharing_enabled) return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4">
      <p className="text-lg text-muted-foreground">Public sharing is disabled</p>
    </div>
  );

  if (!maid) return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4">
      <p className="text-lg text-muted-foreground">Profile not found</p>
    </div>
  );

  const pf: PublicFields = (settings?.public_fields as PublicFields) || { name: true, location: true, skills: true, salary: true, photo: true, experience: true };
  const services = (maid.services || []) as ServiceType[];
  const skills = (maid.skills || {}) as Record<string, string[]>;
  const companyPhone = settings?.company_phone || "";
  const companyName = settings?.company_name || "kaamvali.com";
  const logoUrl = settings?.logo_url || "";
  const maidDisplayId = maid.maid_id || maid.id?.slice(0, 8);
  const workAreas = maid.work_area?.split(",").map((a: string) => a.trim()).filter(Boolean) || [];

  const hireWhatsApp = () => {
    if (!companyPhone) return;
    const msg = `Hi, I am interested in hiring ${maid.name}, Maid ID: ${maidDisplayId}`;
    window.open(getWhatsAppLink(companyPhone, msg), "_blank");
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Compact Header */}
      <header className="sticky top-0 z-30 flex h-12 items-center justify-between border-b border-border bg-card/90 px-3 backdrop-blur-sm">
        <div className="flex items-center gap-1.5 min-w-0">
          {logoUrl ? (
            <img src={logoUrl} alt={companyName} className="h-6 w-6 rounded object-contain shrink-0" />
          ) : null}
          <span className="font-semibold text-sm text-foreground truncate">{companyName}</span>
        </div>
        <div className="flex gap-1.5 shrink-0">
          <Button size="sm" variant="ghost" onClick={copyLink} className="h-8 px-2 text-xs">
            <Copy className="h-3.5 w-3.5" />
          </Button>
          <Button size="sm" variant="ghost" onClick={shareWhatsApp} className="h-8 px-2 text-xs">
            <Share2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </header>

      <div className="mx-auto max-w-lg px-3 py-3 space-y-3">
        {/* Profile Hero - Compact */}
        <Card className="overflow-hidden">
          <div className="p-4">
            <div className="flex gap-3 items-start">
              {pf.photo && (
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-xl font-bold text-primary">
                  {maid.photo_url ? (
                    <img src={maid.photo_url} alt={maid.name} className="h-full w-full rounded-lg object-cover" />
                  ) : maid.name.charAt(0)}
                </div>
              )}
              <div className="flex-1 min-w-0">
                {pf.name && (
                  <h1 className="text-lg font-bold text-foreground leading-tight truncate">
                    {maid.worker_type === "couple" && maid.partner_name ? `${maid.name} + ${maid.partner_name}` : maid.name}
                    {maid.worker_type === "couple" && <Badge className="ml-1.5 text-[9px] align-middle">COUPLE</Badge>}
                  </h1>
                )}
                {maidDisplayId && (
                  <span className="text-[10px] font-mono text-muted-foreground">{maidDisplayId}</span>
                )}
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {services.map((s) => (
                    <Badge key={s} className="text-[10px] px-1.5 py-0">{SERVICE_LABELS[s]}</Badge>
                  ))}
                </div>
              </div>
            </div>

            {/* Quick Stats Row */}
            <div className="flex items-center gap-3 mt-3 pt-3 border-t border-border">
              {pf.location && workAreas.length > 0 && (
                <div className="flex items-center gap-1 min-w-0 flex-1">
                  <MapPin className="h-3 w-3 text-muted-foreground shrink-0" />
                  <span className="text-xs text-muted-foreground truncate">{workAreas.join(", ")}</span>
                </div>
              )}
              <div className="flex items-center gap-1 shrink-0">
                <Clock className="h-3 w-3 text-muted-foreground" />
                <span className="text-xs text-muted-foreground">{maid.work_hours === "24" ? "Live-in" : `${maid.work_hours}hrs`}</span>
              </div>
              {pf.salary && maid.salary_expectation && (
                <div className="flex items-center gap-0.5 shrink-0">
                  <IndianRupee className="h-3 w-3 text-muted-foreground" />
                  <span className="text-xs font-medium text-foreground">₹{maid.salary_expectation.toLocaleString()}</span>
                </div>
              )}
            </div>
          </div>
        </Card>

        {/* Details Grid - Compact */}
        <Card>
          <CardContent className="p-3">
            <div className="grid grid-cols-3 gap-2">
              {maid.age && <DetailCompact icon={<User className="h-3 w-3" />} label="Age" value={`${maid.age} yrs`} />}
              <DetailCompact icon={<User className="h-3 w-3" />} label="Gender" value={maid.gender?.charAt(0).toUpperCase() + maid.gender?.slice(1)} />
              <DetailCompact icon={<Briefcase className="h-3 w-3" />} label="Work" value={maid.work_type?.replace("_", " ").replace(/\b\w/g, (c: string) => c.toUpperCase())} />
              {pf.experience && maid.experience_years && (
                <DetailCompact icon={<Star className="h-3 w-3" />} label="Exp" value={`${maid.experience_years} yrs`} />
              )}
              {maid.religion && <DetailCompact icon={<Heart className="h-3 w-3" />} label="Religion" value={maid.religion} />}
              {maid.languages?.length > 0 && (
                <DetailCompact icon={<Globe className="h-3 w-3" />} label="Languages" value={maid.languages.join(", ")} className="col-span-2" />
              )}
              {maid.community && <DetailCompact icon={<User className="h-3 w-3" />} label="Community" value={maid.community} />}
            </div>
          </CardContent>
        </Card>

        {/* Skills - Compact */}
        {pf.skills && services.map((service) => {
          const allSkills = SERVICE_SKILLS[service] || [];
          const maidSkills: string[] = skills[service] || [];
          if (maidSkills.length === 0) return null;
          return (
            <Card key={service}>
              <CardContent className="p-3">
                <h3 className="text-xs font-semibold text-primary mb-2">{SERVICE_LABELS[service]} Skills</h3>
                <div className="flex flex-wrap gap-1.5">
                  {allSkills.map((skill) => {
                    if (!maidSkills.includes(skill)) return null;
                    return (
                      <div key={skill} className="flex items-center gap-1 text-[11px] text-foreground bg-muted/50 rounded-full px-2 py-0.5">
                        <CheckCircle2 className="h-3 w-3 text-green-500 shrink-0" /> {skill}
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          );
        })}

        {/* Contact - Sticky Bottom on Mobile */}
        {companyPhone && (
          <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-border bg-card/95 backdrop-blur-sm p-3 sm:relative sm:border-t-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
            <div className="flex gap-2 max-w-lg mx-auto">
              <a href={`tel:${companyPhone}`} className="flex-1">
                <Button size="sm" className="w-full gap-1.5 h-10 text-sm">
                  <Phone className="h-4 w-4" /> Call Now
                </Button>
              </a>
              <Button size="sm" variant="outline" className="flex-1 gap-1.5 h-10 text-sm" onClick={hireWhatsApp}>
                <MessageCircle className="h-4 w-4" /> WhatsApp
              </Button>
            </div>
          </div>
        )}

        <p className="text-center text-[10px] text-muted-foreground pb-20 sm:pb-4 pt-2">
          Powered by {companyName}
        </p>
      </div>
    </div>
  );
}

function DetailCompact({ icon, label, value, className = "" }: { icon: React.ReactNode; label: string; value: string; className?: string }) {
  return (
    <div className={`flex items-start gap-1.5 ${className}`}>
      <span className="text-muted-foreground mt-0.5 shrink-0">{icon}</span>
      <div className="min-w-0">
        <p className="text-[9px] text-muted-foreground uppercase tracking-wider">{label}</p>
        <p className="text-xs font-medium text-foreground truncate">{value}</p>
      </div>
    </div>
  );
}
