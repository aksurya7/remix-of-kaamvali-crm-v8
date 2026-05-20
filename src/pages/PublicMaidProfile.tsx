// PHASE SHARE.1 — DEPRECATED public share route.
// The legacy /share/maid/:id URL fetched the full maids row and is a privacy risk.
// It now renders a branded message only; operators must reshare to generate a
// secure tokenized link (/p/:handle).
import { useEffect, useState } from "react";
import { Loader2, AlertCircle, Phone, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { getWhatsAppLink } from "@/lib/whatsappUtils";

export default function PublicMaidProfile() {
  const [settings, setSettings] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex,nofollow";
    document.head.appendChild(meta);
    return () => { document.head.removeChild(meta); };
  }, []);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("company_settings")
        .select("company_name, logo_url, company_phone").limit(1).maybeSingle();
      setSettings(data);
      setLoading(false);
    })();
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const name = settings?.company_name ?? "Kaamvali";
  const phone = settings?.company_phone ?? "";

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900">
      <header className="sticky top-0 z-30 flex h-12 items-center gap-2 border-b border-border bg-card/90 px-3 backdrop-blur-sm">
        {settings?.logo_url && <img src={settings.logo_url} alt={name} className="h-6 w-6 rounded object-contain" />}
        <span className="font-semibold text-sm">{name}</span>
      </header>
      <div className="mx-auto max-w-lg px-4 py-12 text-center space-y-6">
        <AlertCircle className="mx-auto h-12 w-12 text-muted-foreground" />
        <div className="space-y-2">
          <p className="text-base font-medium">This link format is no longer supported</p>
          <p className="text-sm text-muted-foreground">
            For security, profile links are now time-limited. Please contact us for an updated link.
          </p>
        </div>
        {phone && (
          <div className="flex gap-2 justify-center">
            <a href={`tel:${phone}`}>
              <Button size="sm" className="gap-1.5"><Phone className="h-4 w-4" /> Call us</Button>
            </a>
            <Button size="sm" variant="outline" className="gap-1.5"
              onClick={() => window.open(getWhatsAppLink(phone, "Hi, please share an updated profile link"), "_blank")}>
              <MessageCircle className="h-4 w-4" /> WhatsApp
            </Button>
          </div>
        )}
        <p className="text-[10px] text-muted-foreground">Powered by {name}</p>
      </div>
    </div>
  );
}
