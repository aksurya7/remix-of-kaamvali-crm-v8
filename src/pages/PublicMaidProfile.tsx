import { useParams } from "react-router-dom";
import { useState, useEffect } from "react";
import { SERVICE_LABELS, ServiceType } from "@/types/maid";
import { SERVICE_SKILLS } from "@/data/serviceSkills";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { MapPin, Clock, IndianRupee, Star, CheckCircle2, Loader2, Copy, Share2, Phone, MessageCircle } from "lucide-react";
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
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-card/80 px-4 backdrop-blur-sm">
        <div className="flex items-center gap-2">
          {logoUrl ? (
            <img src={logoUrl} alt={companyName} className="h-8 w-8 rounded object-contain" />
          ) : null}
          <span className="font-bold text-foreground">{companyName}</span>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={copyLink}><Copy className="mr-1 h-3 w-3" /> Copy Link</Button>
          <Button size="sm" variant="outline" onClick={shareWhatsApp}><Share2 className="mr-1 h-3 w-3" /> WhatsApp</Button>
        </div>
      </header>

      <div className="mx-auto max-w-2xl p-4">
        <Card className="mb-4 overflow-hidden">
          <div className="bg-gradient-to-r from-primary/10 to-primary/5 p-6">
            <div className="flex gap-5">
              {pf.photo && (
                <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-xl bg-primary/20 text-3xl font-bold text-primary">
                  {maid.photo_url ? (
                    <img src={maid.photo_url} alt={maid.name} className="h-full w-full rounded-xl object-cover" />
                  ) : maid.name.charAt(0)}
                </div>
              )}
              <div className="flex-1">
                {pf.name && (
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="text-2xl font-bold text-foreground">{maid.name}</h1>
                    {maidDisplayId && <Badge variant="outline" className="text-[10px] font-mono">{maidDisplayId}</Badge>}
                  </div>
                )}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {services.map((s) => (
                    <Badge key={s} className="text-xs">{SERVICE_LABELS[s]}</Badge>
                  ))}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
                  {pf.location && (
                    <div className="flex items-center gap-1.5 text-muted-foreground col-span-2">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      <div className="flex flex-wrap gap-1">
                        {workAreas.map((a: string) => (
                          <Badge key={a} variant="outline" className="text-[10px]">{a}</Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" /><span className="text-xs">{maid.work_hours === "24" ? "24 Hrs (Live-in)" : `${maid.work_hours} Hrs`}</span>
                  </div>
                  {pf.salary && maid.salary_expectation && (
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <IndianRupee className="h-3.5 w-3.5" /><span className="text-xs">₹{maid.salary_expectation.toLocaleString()}</span>
                    </div>
                  )}
                  {pf.experience && maid.experience_years && (
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <Star className="h-3.5 w-3.5" /><span className="text-xs">{maid.experience_years} years exp</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <CardContent className="p-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              {maid.age && <Detail label="Age" value={`${maid.age} years`} />}
              <Detail label="Gender" value={maid.gender?.charAt(0).toUpperCase() + maid.gender?.slice(1)} />
              {maid.religion && <Detail label="Religion" value={maid.religion} />}
              {maid.community && <Detail label="Community" value={maid.community} />}
              {maid.languages?.length > 0 && <Detail label="Languages" value={maid.languages.join(", ")} />}
              <Detail label="Work Type" value={maid.work_type?.replace("_", " ").replace(/\b\w/g, (c: string) => c.toUpperCase())} />
            </div>
          </CardContent>
        </Card>

        {/* Skills */}
        {pf.skills && services.map((service) => {
          const allSkills = SERVICE_SKILLS[service] || [];
          const maidSkills: string[] = skills[service] || [];
          if (maidSkills.length === 0) return null;
          return (
            <Card key={service} className="mb-3">
              <CardContent className="p-4">
                <h3 className="mb-3 text-sm font-semibold text-primary">{SERVICE_LABELS[service]} Skills</h3>
                <div className="grid grid-cols-2 gap-2">
                  {allSkills.map((skill) => {
                    if (!maidSkills.includes(skill)) return null;
                    return (
                      <div key={skill} className="flex items-center gap-1.5 text-xs text-foreground">
                        <CheckCircle2 className="h-3.5 w-3.5 text-green-500" /> {skill}
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          );
        })}

        {/* Contact buttons */}
        {companyPhone && (
          <Card className="mb-3">
            <CardContent className="p-4 text-center space-y-3">
              <p className="text-sm text-muted-foreground">Interested? Contact us:</p>
              <div className="flex flex-col sm:flex-row gap-2 justify-center">
                <a href={`tel:${companyPhone}`}>
                  <Button className="gap-2 w-full sm:w-auto">
                    <Phone className="h-4 w-4" /> Call Now: {companyPhone}
                  </Button>
                </a>
                <Button variant="outline" className="gap-2" onClick={hireWhatsApp}>
                  <MessageCircle className="h-4 w-4" /> Hire via WhatsApp
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        <p className="text-center text-xs text-muted-foreground py-8">
          Powered by {companyName}
        </p>
      </div>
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
