import { useParams } from "react-router-dom";
import { useState, useEffect } from "react";
import { SERVICE_LABELS, ServiceType } from "@/types/maid";
import { SERVICE_SKILLS } from "@/data/serviceSkills";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { MapPin, Clock, IndianRupee, Star, CheckCircle2, Circle, Loader2, Copy, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import ProfileCompletionBar from "@/components/ProfileCompletionBar";
import { getMaidCompletion } from "@/lib/profileCompletion";

export default function PublicMaidProfile() {
  const { id } = useParams();
  const [maid, setMaid] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    const fetch = async () => {
      const { data } = await supabase.from("maids").select("*").eq("id", id!).maybeSingle();
      if (data) setMaid(data);
      setLoading(false);
    };
    fetch();
  }, [id]);

  const copyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    toast({ title: "Link Copied!" });
  };

  const shareWhatsApp = () => {
    const url = encodeURIComponent(window.location.href);
    const text = encodeURIComponent(`Check out this profile on kaamvali.com: ${maid?.name}`);
    window.open(`https://wa.me/?text=${text}%20${url}`, "_blank");
  };

  if (loading) return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );

  if (!maid) return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4">
      <p className="text-lg text-muted-foreground">Profile not found</p>
    </div>
  );

  const services = (maid.services || []) as ServiceType[];
  const skills = (maid.skills || {}) as Record<string, string[]>;
  const completion = getMaidCompletion(maid);

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-card/80 px-4 backdrop-blur-sm">
        <span className="font-bold text-foreground">kaamvali.com</span>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={copyLink}><Copy className="mr-1 h-3 w-3" /> Copy Link</Button>
          <Button size="sm" variant="outline" onClick={shareWhatsApp}><Share2 className="mr-1 h-3 w-3" /> WhatsApp</Button>
        </div>
      </header>

      <div className="mx-auto max-w-2xl p-4">
        <Card className="mb-4 overflow-hidden">
          <div className="bg-gradient-to-r from-primary/10 to-primary/5 p-6">
            <div className="flex gap-5">
              <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-xl bg-primary/20 text-3xl font-bold text-primary">
                {maid.photo_url ? (
                  <img src={maid.photo_url} alt={maid.name} className="h-full w-full rounded-xl object-cover" />
                ) : maid.name.charAt(0)}
              </div>
              <div className="flex-1">
                <h1 className="text-2xl font-bold text-foreground">{maid.name}</h1>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {services.map((s) => (
                    <Badge key={s} className="text-xs">{SERVICE_LABELS[s]}</Badge>
                  ))}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5" /><span className="text-xs">{maid.work_area}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" /><span className="text-xs">{maid.work_hours === "24" ? "24 Hrs (Live-in)" : `${maid.work_hours} Hrs`}</span>
                  </div>
                  {maid.salary_expectation && (
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <IndianRupee className="h-3.5 w-3.5" /><span className="text-xs">₹{maid.salary_expectation.toLocaleString()}</span>
                    </div>
                  )}
                  {maid.experience_years && (
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <Star className="h-3.5 w-3.5" /><span className="text-xs">{maid.experience_years} years exp</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="mt-4">
              <ProfileCompletionBar percentage={completion.percentage} missing={completion.missing} />
            </div>
          </div>

          <CardContent className="p-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              {maid.age && <Detail label="Age" value={`${maid.age} years`} />}
              <Detail label="Gender" value={maid.gender?.charAt(0).toUpperCase() + maid.gender?.slice(1)} />
              {maid.religion && <Detail label="Religion" value={maid.religion} />}
              {maid.languages?.length > 0 && <Detail label="Languages" value={maid.languages.join(", ")} />}
              <Detail label="Work Type" value={maid.work_type?.replace("_", " ").replace(/\b\w/g, (c: string) => c.toUpperCase())} />
            </div>
          </CardContent>
        </Card>

        {services.map((service) => {
          const allSkills = SERVICE_SKILLS[service] || [];
          const maidSkills: string[] = skills[service] || [];
          if (maidSkills.length === 0) return null;
          return (
            <Card key={service} className="mb-3">
              <CardContent className="p-4">
                <h3 className="mb-3 text-sm font-semibold text-primary">{SERVICE_LABELS[service]} Skills</h3>
                <div className="grid grid-cols-2 gap-2">
                  {allSkills.map((skill) => {
                    const has = maidSkills.includes(skill);
                    if (!has) return null;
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

        <p className="text-center text-xs text-muted-foreground py-8">
          Powered by kaamvali.com — Maid Placement CRM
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
