// PHASE SHARE.1 — Token-gated public profile.
// All data is fetched through the `public-share` edge function (server projection).
// No direct query against the `maids` table happens here.
import { useParams } from "react-router-dom";
import { useEffect, useState } from "react";
import { Loader2, Copy, Share2, Phone, MessageCircle, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { getWhatsAppLink } from "@/lib/whatsappUtils";

type ShareStatus = "active" | "expired" | "revoked" | "disabled" | "not_found" | "error";

interface ShareResponse {
  status: ShareStatus;
  branding?: { company_name: string; logo_url: string | null; primary_color: string };
  cta?: { whatsapp_enabled: boolean; call_enabled: boolean; contact_phone: string; whatsapp_template: string };
  maid?: Record<string, any>;
  maid_ref?: string;
  pdf_enabled?: boolean;
  tracking?: Record<string, any>;
  expires_at?: string;
}

export default function PublicShareProfile() {
  const { handle } = useParams<{ handle: string }>();
  const [data, setData] = useState<ShareResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    // noindex/nofollow on every public profile page
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex,nofollow";
    document.head.appendChild(meta);
    return () => { document.head.removeChild(meta); };
  }, []);

  useEffect(() => {
    if (!handle) return;
    (async () => {
      setLoading(true);
      try {
        const { data: res, error } = await supabase.functions.invoke("public-share", {
          body: { handle },
        });
        if (error) throw error;
        setData(res as ShareResponse);
      } catch (e) {
        setData({ status: "error" });
      } finally {
        setLoading(false);
      }
    })();
  }, [handle]);

  const copyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    toast({ title: "Link copied" });
  };
  const shareWA = () => {
    const url = encodeURIComponent(window.location.href);
    const text = encodeURIComponent(`Check out this profile`);
    window.open(`https://wa.me/?text=${text}%20${url}`, "_blank");
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const branding = data?.branding ?? { company_name: "Kaamvali", logo_url: null, primary_color: "#f97316" };
  const cta = data?.cta;
  const status = data?.status ?? "not_found";

  // Header (always shown)
  const Header = (
    <header className="sticky top-0 z-30 flex h-12 items-center justify-between border-b border-border bg-card/90 px-3 backdrop-blur-sm">
      <div className="flex items-center gap-1.5 min-w-0">
        {branding.logo_url && <img src={branding.logo_url} alt={branding.company_name} className="h-6 w-6 rounded object-contain shrink-0" />}
        <span className="font-semibold text-sm text-foreground truncate">{branding.company_name}</span>
      </div>
      <div className="flex gap-1.5 shrink-0">
        <Button size="sm" variant="ghost" onClick={copyLink} className="h-8 px-2"><Copy className="h-3.5 w-3.5" /></Button>
        <Button size="sm" variant="ghost" onClick={shareWA} className="h-8 px-2"><Share2 className="h-3.5 w-3.5" /></Button>
      </div>
    </header>
  );

  // Non-active states: branded message + CTAs only
  if (status !== "active") {
    const messages: Record<ShareStatus, string> = {
      expired: "This profile link has expired. Please contact us for fresh, updated profiles.",
      revoked: "This profile link has been revoked. Please contact us for updated profiles.",
      disabled: "Public sharing is currently disabled.",
      not_found: "This profile link is invalid or no longer exists.",
      error: "Something went wrong loading this profile.",
      active: "",
    };
    return (
      <div className="min-h-screen bg-neutral-50 text-neutral-900">
        {Header}
        <div className="mx-auto max-w-lg px-4 py-12 text-center space-y-6">
          <AlertCircle className="mx-auto h-12 w-12 text-muted-foreground" />
          <p className="text-base text-foreground">{messages[status]}</p>
          {cta?.contact_phone && (
            <div className="flex gap-2 justify-center">
              {cta.call_enabled && (
                <a href={`tel:${cta.contact_phone}`}>
                  <Button size="sm" className="gap-1.5"><Phone className="h-4 w-4" /> Call us</Button>
                </a>
              )}
              {cta.whatsapp_enabled && (
                <Button size="sm" variant="outline" className="gap-1.5"
                  onClick={() => window.open(getWhatsAppLink(cta.contact_phone, "Hi, please share fresh profiles"), "_blank")}>
                  <MessageCircle className="h-4 w-4" /> WhatsApp
                </Button>
              )}
            </div>
          )}
          <p className="text-[10px] text-muted-foreground">Powered by {branding.company_name}</p>
        </div>
      </div>
    );
  }

  // Active: render projected fields only
  const m = data!.maid ?? {};
  const skills: Record<string, string[]> = (m.skills && typeof m.skills === "object") ? m.skills : {};
  const languages: string[] = Array.isArray(m.languages) ? m.languages : [];
  const services: string[] = Array.isArray(m.services) ? m.services : [];

  const hireWA = () => {
    if (!cta?.contact_phone) return;
    const msg = cta.whatsapp_template || `Hi, I am interested in profile ref ${data?.maid_ref ?? ""}`;
    window.open(getWhatsAppLink(cta.contact_phone, msg), "_blank");
  };

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900">
      {Header}
      <div className="mx-auto max-w-lg px-3 py-3 space-y-3">
        <div className="rounded-lg bg-card border border-border p-4 space-y-3">
          <div className="flex items-center gap-3">
            {m.photo_url ? (
              <img src={m.photo_url} alt={m.name ?? "Profile"} className="h-20 w-20 rounded-full object-cover border" />
            ) : (
              <div className="h-20 w-20 rounded-full bg-muted flex items-center justify-center text-2xl font-semibold text-muted-foreground">
                {(m.name ?? "?").slice(0, 1)}
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-lg font-semibold leading-tight">{m.name ?? "Profile"}</h1>
              {data?.maid_ref && <p className="text-[11px] text-muted-foreground">Ref: {data.maid_ref}</p>}
              <p className="text-xs text-muted-foreground">
                {[m.age ? `${m.age} yrs` : null, m.gender, m.religion].filter(Boolean).join(" • ")}
              </p>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-2 text-xs">
            {m.experience_years != null && <Row label="Experience" value={`${m.experience_years} yrs`} />}
            {m.work_type && <Row label="Work type" value={String(m.work_type).replace("_", " ")} />}
            {m.work_hours && <Row label="Hours" value={`${m.work_hours}h`} />}
            {m.work_area && <Row label="Area" value={m.work_area} />}
            {m.available_now != null && <Row label="Available" value={m.available_now ? "Now" : (m.joining_urgency || "Later")} />}
            {(m.salary_min || m.salary_max) && (
              <Row label="Salary" value={`₹${(m.salary_min ?? 0).toLocaleString()} – ₹${(m.salary_max ?? 0).toLocaleString()}`} />
            )}
          </dl>

          {services.length > 0 && <ChipRow label="Services" values={services.map((s) => s.replace(/_/g, " "))} />}
          {languages.length > 0 && <ChipRow label="Languages" values={languages} />}

          {Object.keys(skills).length > 0 && (
            <div className="space-y-1">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Skills</p>
              {Object.entries(skills).map(([k, vals]) => (
                <div key={k} className="text-xs">
                  <span className="font-medium capitalize">{k.replace(/_/g, " ")}: </span>
                  <span className="text-muted-foreground">{(vals as string[]).join(", ")}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {data?.expires_at && (
          <p className="text-center text-[10px] text-muted-foreground">
            This link expires {new Date(data.expires_at).toLocaleDateString()}
          </p>
        )}

        {cta?.contact_phone && (cta.call_enabled || cta.whatsapp_enabled) && (
          <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-border bg-card/95 backdrop-blur-sm p-3 sm:relative sm:border-t-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
            <div className="flex gap-2 max-w-lg mx-auto">
              {cta.call_enabled && (
                <a href={`tel:${cta.contact_phone}`} className="flex-1">
                  <Button size="sm" className="w-full gap-1.5 h-10"><Phone className="h-4 w-4" /> Call Now</Button>
                </a>
              )}
              {cta.whatsapp_enabled && (
                <Button size="sm" variant="outline" className="flex-1 gap-1.5 h-10" onClick={hireWA}>
                  <MessageCircle className="h-4 w-4" /> WhatsApp
                </Button>
              )}
            </div>
          </div>
        )}

        <p className="text-center text-[10px] text-muted-foreground pb-20 sm:pb-4 pt-2">
          Powered by {branding.company_name}
        </p>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}

function ChipRow({ label, values }: { label: string; values: string[] }) {
  return (
    <div className="space-y-1">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <div className="flex flex-wrap gap-1">
        {values.map((v, i) => (
          <span key={i} className="text-[11px] px-2 py-0.5 rounded-full bg-muted text-foreground capitalize">{v}</span>
        ))}
      </div>
    </div>
  );
}
