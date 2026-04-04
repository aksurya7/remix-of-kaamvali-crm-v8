import { useParams, Link } from "react-router-dom";
import { useState, useEffect } from "react";
import AppLayout from "@/components/layout/AppLayout";
import { SERVICE_LABELS, SERVICE_ICONS, ServiceType, MaidProfile as MaidProfileType } from "@/types/maid";
import { SERVICE_SKILLS } from "@/data/serviceSkills";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { generateMaidPDF, DEFAULT_TEMPLATE, ProfileTemplate } from "@/lib/pdfProfile";
import { ArrowLeft, Phone, FileText, MapPin, Clock, IndianRupee, Star, CheckCircle2, Circle, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export default function MaidProfile() {
  const { id } = useParams();
  const [maid, setMaid] = useState<MaidProfileType | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const { data } = await supabase.from("maids").select("*").eq("id", id!).maybeSingle();
      if (data) setMaid(data as unknown as MaidProfileType);
      setLoading(false);
    };
    fetch();
  }, [id]);

  const getTemplate = (): ProfileTemplate => {
    const saved = localStorage.getItem("profile_template");
    return saved ? JSON.parse(saved) : DEFAULT_TEMPLATE;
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

  return (
    <AppLayout>
      <div className="mx-auto max-w-3xl">
        <div className="mb-4 flex items-center gap-2">
          <Link to="/maids"><Button variant="ghost" size="sm"><ArrowLeft className="mr-1 h-4 w-4" /> Back</Button></Link>
          <div className="flex-1" />
          <Button size="sm" variant="outline" onClick={() => generateMaidPDF(maid, getTemplate())}>
            <FileText className="mr-1 h-3 w-3" /> Download PDF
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
                <div className="flex items-center gap-2">
                  <h1 className="text-2xl font-bold text-foreground">{maid.name}</h1>
                  <Badge variant={maid.status === "active" ? "default" : "secondary"}>{maid.status}</Badge>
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
          </div>

          <CardContent className="p-4">
            <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
              <Detail label="Phone" value={maid.phone} />
              {maid.alt_phone && <Detail label="Alt Phone" value={maid.alt_phone} />}
              {maid.age && <Detail label="Age" value={`${maid.age} years`} />}
              <Detail label="Gender" value={maid.gender.charAt(0).toUpperCase() + maid.gender.slice(1)} />
              {maid.religion && <Detail label="Religion" value={maid.religion} />}
              {languages.length > 0 && <Detail label="Languages" value={languages.join(", ")} />}
              <Detail label="Work Type" value={maid.work_type.replace("_", " ").replace(/\b\w/g, (c) => c.toUpperCase())} />
              <Detail label="Current Address" value={maid.current_address} />
              {maid.native_place && <Detail label="Native Place" value={maid.native_place} />}
              {maid.lead_source && <Detail label="Lead Source" value={maid.lead_source.replace("_", " ").replace(/\b\w/g, (c) => c.toUpperCase())} />}
            </div>

            {documents.length > 0 && (
              <div className="mt-3">
                <p className="text-xs font-semibold text-muted-foreground mb-1">Documents</p>
                <div className="flex flex-wrap gap-1.5">
                  {documents.map((doc: any, i: number) => (
                    <Badge key={i} variant="outline" className="text-[10px] gap-1">
                      <CheckCircle2 className="h-3 w-3 text-green-500" /> {doc.name || doc.type}
                    </Badge>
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

        <div className="flex gap-3 pb-6">
          <a href={`tel:${maid.phone}`} className="flex-1">
            <Button variant="outline" className="w-full"><Phone className="mr-1 h-4 w-4" /> Call</Button>
          </a>
          <Button className="flex-1" onClick={() => generateMaidPDF(maid, getTemplate())}>
            <FileText className="mr-1 h-4 w-4" /> Download PDF
          </Button>
        </div>
      </div>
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
