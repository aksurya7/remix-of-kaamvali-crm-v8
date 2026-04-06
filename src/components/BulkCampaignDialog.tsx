import { useState, useEffect, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { AlertTriangle, MessageCircle, Play, Pause, Square, Check, X, Clock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getWhatsAppLink } from "@/lib/whatsappUtils";
import { useToast } from "@/hooks/use-toast";

interface Recipient {
  name: string;
  phone: string;
  variables: Record<string, string>;
}

interface BulkCampaignDialogProps {
  open: boolean;
  onClose: () => void;
  recipients: Recipient[];
  entityType: "maid" | "client";
}

type MessageStatus = "pending" | "sent" | "skipped" | "failed";

export default function BulkCampaignDialog({ open, onClose, recipients, entityType }: BulkCampaignDialogProps) {
  const [templates, setTemplates] = useState<any[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [messageTemplate, setMessageTemplate] = useState("");
  const [statuses, setStatuses] = useState<Record<number, MessageStatus>>({});
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [sending, setSending] = useState(false);
  const [paused, setPaused] = useState(false);
  const [dailyLimit, setDailyLimit] = useState(50);
  const [sentToday, setSentToday] = useState(0);
  const pausedRef = useRef(false);
  const cancelRef = useRef(false);
  const { toast } = useToast();

  useEffect(() => {
    if (open) {
      fetchTemplates();
      fetchLimits();
      setStatuses({});
      setCurrentIndex(-1);
      setSending(false);
      setPaused(false);
      cancelRef.current = false;
      pausedRef.current = false;
    }
  }, [open]);

  const fetchTemplates = async () => {
    const { data } = await supabase.from("whatsapp_templates").select("*").order("created_at");
    if (data) setTemplates(data);
  };

  const fetchLimits = async () => {
    const { data: settings } = await supabase.from("company_settings").select("daily_whatsapp_limit").limit(1).maybeSingle();
    if (settings) setDailyLimit((settings as any).daily_whatsapp_limit || 50);
    
    const today = new Date().toISOString().split("T")[0];
    const { count } = await supabase.from("message_logs").select("*", { count: "exact", head: true }).gte("created_at", today);
    setSentToday(count || 0);
  };

  const replaceVariables = (template: string, vars: Record<string, string>): string => {
    let result = template;
    Object.entries(vars).forEach(([key, value]) => {
      result = result.replace(new RegExp(`\\{\\{${key}\\}\\}`, "g"), value || "N/A");
    });
    return result;
  };

  const handleTemplateSelect = (templateId: string) => {
    setSelectedTemplate(templateId);
    const tmpl = templates.find((t) => t.id === templateId);
    if (tmpl) setMessageTemplate(tmpl.body);
  };

  const campaignId = useRef(crypto.randomUUID());

  const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  const startCampaign = async () => {
    if (!messageTemplate.trim()) return;
    setSending(true);
    cancelRef.current = false;
    pausedRef.current = false;
    campaignId.current = crypto.randomUUID();

    for (let i = 0; i < recipients.length; i++) {
      if (cancelRef.current) break;

      while (pausedRef.current) {
        await delay(500);
        if (cancelRef.current) break;
      }
      if (cancelRef.current) break;

      if (sentToday + i >= dailyLimit) {
        toast({ title: "Daily limit reached", description: `Limit: ${dailyLimit} messages/day`, variant: "destructive" });
        break;
      }

      setCurrentIndex(i);
      const r = recipients[i];
      const finalMessage = replaceVariables(messageTemplate, r.variables);

      try {
        const link = getWhatsAppLink(r.phone, finalMessage);
        window.open(link, "_blank");

        await supabase.from("message_logs").insert({
          campaign_id: campaignId.current,
          sender: "Admin",
          recipient_name: r.name,
          recipient_phone: r.phone,
          message_body: finalMessage,
          status: "sent",
          template_id: selectedTemplate || null,
        });

        setStatuses((prev) => ({ ...prev, [i]: "sent" }));
      } catch {
        setStatuses((prev) => ({ ...prev, [i]: "failed" }));
      }

      // Random delay 5-8 seconds
      if (i < recipients.length - 1) {
        const waitTime = 5000 + Math.random() * 3000;
        await delay(waitTime);
      }
    }

    setSending(false);
    toast({ title: "Campaign completed", description: `Processed ${recipients.length} messages` });
  };

  const togglePause = () => {
    pausedRef.current = !pausedRef.current;
    setPaused(pausedRef.current);
  };

  const cancelCampaign = () => {
    cancelRef.current = true;
    setSending(false);
  };

  const sentCount = Object.values(statuses).filter((s) => s === "sent").length;
  const failedCount = Object.values(statuses).filter((s) => s === "failed").length;
  const progress = recipients.length > 0 ? (Object.keys(statuses).length / recipients.length) * 100 : 0;
  const remainingLimit = Math.max(0, dailyLimit - sentToday);

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o && !sending) onClose(); }}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageCircle className="h-5 w-5 text-green-600" />
            Bulk WhatsApp Campaign
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Warnings */}
          <div className="rounded-md border border-yellow-300 bg-yellow-50 p-3 text-xs text-yellow-800 flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">Safety Notice</p>
              <p>Messages open via WhatsApp — you must click Send in each tab. Delay of 5-8 seconds between messages mimics human behavior.</p>
              <p className="mt-1">Daily limit: <strong>{remainingLimit}/{dailyLimit}</strong> remaining</p>
            </div>
          </div>

          {/* Recipients */}
          <div>
            <Label className="text-xs">Recipients ({recipients.length})</Label>
            <div className="mt-1 max-h-24 overflow-y-auto rounded border p-2 space-y-1">
              {recipients.map((r, i) => (
                <div key={i} className="flex items-center gap-2 text-xs">
                  {statuses[i] === "sent" && <Check className="h-3 w-3 text-green-600" />}
                  {statuses[i] === "failed" && <X className="h-3 w-3 text-red-600" />}
                  {statuses[i] === "skipped" && <Clock className="h-3 w-3 text-yellow-600" />}
                  {!statuses[i] && currentIndex === i && <MessageCircle className="h-3 w-3 text-primary animate-pulse" />}
                  {!statuses[i] && currentIndex !== i && <span className="h-3 w-3 rounded-full border" />}
                  <span className={currentIndex === i ? "font-medium text-foreground" : "text-muted-foreground"}>
                    {r.name} — {r.phone}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Template */}
          {!sending && (
            <>
              <div className="space-y-1.5">
                <Label>Template</Label>
                <Select value={selectedTemplate} onValueChange={handleTemplateSelect}>
                  <SelectTrigger><SelectValue placeholder="Select template" /></SelectTrigger>
                  <SelectContent>
                    {templates.map((t) => (
                      <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Message Template</Label>
                <Textarea
                  value={messageTemplate}
                  onChange={(e) => setMessageTemplate(e.target.value)}
                  rows={5}
                  placeholder="Use {{name}}, {{location}}, {{services}}, {{salary}}..."
                />
                <p className="text-[10px] text-muted-foreground">Variables will be replaced per recipient</p>
              </div>
            </>
          )}

          {/* Progress */}
          {sending && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span>Progress: {sentCount + failedCount}/{recipients.length}</span>
                <span className="flex items-center gap-2">
                  <Badge variant="default" className="text-[10px]">{sentCount} sent</Badge>
                  {failedCount > 0 && <Badge variant="destructive" className="text-[10px]">{failedCount} failed</Badge>}
                </span>
              </div>
              <Progress value={progress} className="h-2" />
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          {!sending ? (
            <>
              <Button variant="outline" onClick={onClose}>Cancel</Button>
              <Button
                onClick={startCampaign}
                disabled={!messageTemplate.trim() || recipients.length === 0 || remainingLimit <= 0}
                className="bg-green-600 hover:bg-green-700"
              >
                <Play className="mr-1 h-4 w-4" /> Start Campaign ({Math.min(recipients.length, remainingLimit)} msgs)
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={togglePause}>
                {paused ? <Play className="mr-1 h-4 w-4" /> : <Pause className="mr-1 h-4 w-4" />}
                {paused ? "Resume" : "Pause"}
              </Button>
              <Button variant="destructive" onClick={cancelCampaign}>
                <Square className="mr-1 h-4 w-4" /> Stop
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
