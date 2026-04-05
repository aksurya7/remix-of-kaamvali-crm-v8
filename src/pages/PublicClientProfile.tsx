import { useParams } from "react-router-dom";
import { useState, useEffect } from "react";
import { SERVICE_LABELS, ServiceType } from "@/types/maid";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { MapPin, Clock, IndianRupee, Loader2, Copy, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import ProfileCompletionBar from "@/components/ProfileCompletionBar";
import { getClientCompletion } from "@/lib/profileCompletion";

export default function PublicClientProfile() {
  const { id } = useParams();
  const [client, setClient] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    const fetch = async () => {
      const { data } = await supabase.from("clients").select("*").eq("id", id!).maybeSingle();
      if (data) setClient(data);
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
    const text = encodeURIComponent(`Client requirement on kaamvali.com: ${client?.client_name}`);
    window.open(`https://wa.me/?text=${text}%20${url}`, "_blank");
  };

  if (loading) return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  if (!client) return <div className="flex min-h-screen flex-col items-center justify-center bg-background"><p className="text-lg text-muted-foreground">Requirement not found</p></div>;

  const completion = getClientCompletion(client);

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
        <Card className="overflow-hidden">
          <div className="bg-gradient-to-r from-primary/10 to-primary/5 p-6">
            <h1 className="text-2xl font-bold text-foreground">{client.client_name}</h1>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(client.services_needed || []).map((s: string) => (
                <Badge key={s} className="text-xs">{SERVICE_LABELS[s as ServiceType] || s}</Badge>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-4 text-sm text-muted-foreground">
              <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {client.location}</span>
              {client.budget_max > 0 && <span className="flex items-center gap-1"><IndianRupee className="h-3.5 w-3.5" /> ₹{client.budget_min?.toLocaleString()}-{client.budget_max?.toLocaleString()}</span>}
              <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {client.hours_needed === "24" ? "24 Hrs (Live-in)" : `${client.hours_needed} Hrs`}</span>
            </div>
            <div className="mt-4">
              <ProfileCompletionBar percentage={completion.percentage} missing={completion.missing} />
            </div>
          </div>
          <CardContent className="p-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              {client.timing && <Detail label="Timing" value={client.timing} />}
              {client.bhk && <Detail label="BHK" value={client.bhk} />}
              {client.num_persons && <Detail label="Persons" value={String(client.num_persons)} />}
              {client.special_requirements && <Detail label="Special Requirements" value={client.special_requirements} />}
              <Detail label="Status" value={client.status} />
            </div>
          </CardContent>
        </Card>
        <p className="text-center text-xs text-muted-foreground py-8">Powered by kaamvali.com</p>
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div><p className="text-[10px] text-muted-foreground">{label}</p><p className="text-xs font-medium text-foreground">{value}</p></div>;
}
