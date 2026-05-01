import { useParams } from "react-router-dom";
import { useState, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, Copy, Share2, Phone, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { getWhatsAppLink } from "@/lib/whatsappUtils";
import DynamicProfile from "@/components/profile/DynamicProfile";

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
        {/* Dynamic client-facing profile */}
        <DynamicProfile entity={maid} entityType="maid" viewer="client" canDownloadDocs={false} />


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
