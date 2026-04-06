import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { MessageCircle, Send, ExternalLink } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getWhatsAppShareLink, getWhatsAppLink } from "@/lib/whatsappUtils";
import { useToast } from "@/hooks/use-toast";

interface WhatsAppMessageDialogProps {
  open: boolean;
  onClose: () => void;
  recipientName: string;
  recipientPhone: string;
  variables?: Record<string, string>;
  category?: string;
}

export default function WhatsAppMessageDialog({
  open, onClose, recipientName, recipientPhone, variables = {}, category = "general"
}: WhatsAppMessageDialogProps) {
  const [templates, setTemplates] = useState<any[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<string>("");
  const [message, setMessage] = useState("");
  const { toast } = useToast();

  useEffect(() => {
    if (open) fetchTemplates();
  }, [open]);

  const fetchTemplates = async () => {
    const { data } = await supabase.from("whatsapp_templates").select("*").order("created_at");
    if (data) setTemplates(data);
  };

  const replaceVariables = (template: string): string => {
    let result = template;
    Object.entries(variables).forEach(([key, value]) => {
      result = result.replace(new RegExp(`\\{\\{${key}\\}\\}`, "g"), value || "N/A");
    });
    return result;
  };

  const handleTemplateSelect = (templateId: string) => {
    setSelectedTemplate(templateId);
    const tmpl = templates.find((t) => t.id === templateId);
    if (tmpl) setMessage(replaceVariables(tmpl.body));
  };

  const logMessage = async (status: string) => {
    await supabase.from("message_logs").insert({
      sender: "Admin",
      recipient_name: recipientName,
      recipient_phone: recipientPhone,
      message_body: message,
      status,
      template_id: selectedTemplate || null,
    });
  };

  const handleSend = async () => {
    if (!message.trim()) return;

    if (recipientPhone && recipientPhone !== "0000000000") {
      const link = getWhatsAppLink(recipientPhone, message);
      window.open(link, "_blank");
    } else {
      window.open(getWhatsAppShareLink(message), "_blank");
    }

    await logMessage("sent");
    toast({ title: "WhatsApp opened", description: `Message prepared for ${recipientName}` });
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageCircle className="h-5 w-5 text-green-600" />
            Send WhatsApp to {recipientName}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Template</Label>
            <Select value={selectedTemplate} onValueChange={handleTemplateSelect}>
              <SelectTrigger><SelectValue placeholder="Select a template (optional)" /></SelectTrigger>
              <SelectContent>
                {templates.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name} <span className="text-muted-foreground text-xs">({t.category})</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {Object.keys(variables).length > 0 && (
            <div>
              <Label className="text-xs text-muted-foreground">Available variables</Label>
              <div className="flex flex-wrap gap-1 mt-1">
                {Object.entries(variables).map(([key, val]) => (
                  <Badge key={key} variant="outline" className="text-[10px]">
                    {`{{${key}}}`}: {val || "N/A"}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label>Message</Label>
            <Textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={6}
              placeholder="Type your message..."
            />
            <p className="text-[10px] text-muted-foreground">{message.length} characters</p>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSend} disabled={!message.trim()} className="bg-green-600 hover:bg-green-700">
            <Send className="mr-1 h-4 w-4" /> Send via WhatsApp
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
