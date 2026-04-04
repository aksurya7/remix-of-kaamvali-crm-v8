import { useState, useRef, useEffect } from "react";
import AppLayout from "@/components/layout/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send, Bot, User, Loader2 } from "lucide-react";
import { parseMessage, generateMatchResponse } from "@/lib/chatParser";
import { supabase } from "@/integrations/supabase/client";
import { SERVICE_LABELS, ServiceType } from "@/types/maid";
import ReactMarkdown from "react-markdown";
import { useToast } from "@/hooks/use-toast";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

const WELCOME_MSG = `👋 **Welcome to KaamCRM Assistant!**

I can help you with:
- 📝 **Add a maid** — Just paste or type maid details
- 👤 **Add a client requirement** — Paste requirement text
- 🔍 **Search & match** — Ask "how many maids in Andheri?" or paste a requirement to see matches
- 📚 **Company info** — Ask about policies, terms, etc.

**Try pasting a message like:**
> Requirement – Household + cooking, Location: Dindoshi, Salary: 16-17K, Timing: 9 AM to 6 PM, 2BHK`;

export default function ChatAssistant() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: "assistant", content: WELCOME_MSG },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const handleSend = async () => {
    const text = input.trim();
    if (!text) return;

    setMessages((prev) => [...prev, { role: "user", content: text }]);
    setInput("");
    setLoading(true);

    try {
      const parsed = parseMessage(text);
      let response = "";

      if (parsed.type === "maid" && parsed.data && parsed.confidence >= 0.3) {
        const maidData = parsed.data as any;
        response = `## 📝 Maid Profile Detected\n\n`;
        response += `I extracted the following details:\n\n`;
        if (maidData.name) response += `- **Name:** ${maidData.name}\n`;
        if (maidData.phone) response += `- **Phone:** ${maidData.phone}\n`;
        if (maidData.age) response += `- **Age:** ${maidData.age}\n`;
        if (maidData.services?.length) response += `- **Services:** ${maidData.services.map((s: ServiceType) => SERVICE_LABELS[s]).join(", ")}\n`;
        if (maidData.work_area) response += `- **Work Area:** ${maidData.work_area}\n`;
        if (maidData.salary_expectation) response += `- **Salary:** ₹${maidData.salary_expectation.toLocaleString()}\n`;
        if (maidData.experience_years) response += `- **Experience:** ${maidData.experience_years} years\n`;

        // Try to save to database
        if (maidData.name && maidData.phone) {
          const { error } = await supabase.from("maids").insert({
            name: maidData.name,
            phone: maidData.phone,
            age: maidData.age,
            services: maidData.services || [],
            work_area: maidData.work_area || "Not specified",
            current_address: "Not specified",
            salary_expectation: maidData.salary_expectation,
            experience_years: maidData.experience_years,
          });

          if (error) {
            response += `\n⚠️ Could not save to database (${error.message}). Please complete registration manually.`;
          } else {
            response += `\n✅ **Saved to database!** You can edit the full profile from Maid Directory.`;
            toast({ title: "Maid Added", description: `${maidData.name} saved via chat` });
          }
        } else {
          response += `\n⚠️ Need at least **name** and **phone** to save. Please provide missing details.`;
        }

      } else if (parsed.type === "client" && parsed.data && parsed.confidence >= 0.3) {
        const clientData = parsed.data as any;
        response = `## 👤 Client Requirement Detected\n\n`;
        if (clientData.client_name) response += `- **Client:** ${clientData.client_name}\n`;
        if (clientData.location) response += `- **Location:** ${clientData.location}\n`;
        if (clientData.services_needed?.length) response += `- **Services:** ${clientData.services_needed.map((s: ServiceType) => SERVICE_LABELS[s]).join(", ")}\n`;
        if (clientData.budget_min || clientData.budget_max) response += `- **Budget:** ₹${(clientData.budget_min || 0).toLocaleString()} - ₹${(clientData.budget_max || 0).toLocaleString()}\n`;
        if (clientData.timing) response += `- **Timing:** ${clientData.timing}\n`;
        if (clientData.bhk) response += `- **BHK:** ${clientData.bhk}\n`;
        if (clientData.hours_needed) response += `- **Hours:** ${clientData.hours_needed}\n`;

        // Fetch maids and show match analysis
        const { data: maids } = await supabase.from("maids").select("*");
        if (maids && maids.length > 0) {
          response += `\n---\n\n`;
          response += generateMatchResponse(
            clientData.services_needed || [],
            clientData.location,
            clientData.budget_max,
            maids
          );
        }

        // Save client
        if (clientData.location && clientData.services_needed?.length) {
          const { error } = await supabase.from("clients").insert({
            client_name: clientData.client_name || "Unknown Client",
            phone: clientData.phone || "0000000000",
            location: clientData.location,
            services_needed: clientData.services_needed,
            budget_min: clientData.budget_min || 0,
            budget_max: clientData.budget_max || 0,
            hours_needed: clientData.hours_needed || "8",
            timing: clientData.timing,
            bhk: clientData.bhk,
          });

          if (!error) {
            response += `\n\n✅ **Client requirement saved!**`;
            toast({ title: "Client Added", description: "Requirement saved via chat" });
          }
        }

      } else if (parsed.type === "query") {
        // Handle queries
        const { data: maids } = await supabase.from("maids").select("*");
        const allMaids = maids || [];

        const lower = text.toLowerCase();
        const services = Object.entries(SERVICE_LABELS).filter(([, label]) =>
          lower.includes(label.toLowerCase().split(" ")[0].toLowerCase())
        ).map(([k]) => k as ServiceType);

        if (lower.includes("how many")) {
          let count = allMaids.length;
          let qualifier = "total";

          if (services.length > 0) {
            count = allMaids.filter(m => services.some(s => m.services?.includes(s))).length;
            qualifier = services.map(s => SERVICE_LABELS[s]).join(", ");
          }

          const areas = (await import("@/data/serviceSkills")).MUMBAI_AREAS;
          const area = areas.find(a => lower.includes(a.toLowerCase()));
          if (area) {
            count = allMaids.filter(m => m.work_area?.toLowerCase() === area.toLowerCase()).length;
            qualifier += ` in ${area}`;
          }

          response = `📊 You have **${count}** maids for ${qualifier}.`;
        } else {
          response = generateMatchResponse(services, undefined, undefined, allMaids);
        }

      } else {
        // Check knowledge base
        const { data: kbArticles } = await supabase.from("knowledge_base").select("*");
        const lower = text.toLowerCase();
        const matched = kbArticles?.filter(a =>
          a.title.toLowerCase().includes(lower) || a.content.toLowerCase().includes(lower.substring(0, 20))
        );

        if (matched && matched.length > 0) {
          response = `## 📚 From Knowledge Base\n\n`;
          matched.forEach(a => {
            response += `### ${a.title}\n${a.content}\n\n`;
          });
        } else {
          response = `I'm not sure what you're looking for. Try:\n\n` +
            `- **"Register maid: Name Sunita, phone 9876543210, cook, Andheri"**\n` +
            `- **"Requirement – Household, Location: Dindoshi, Salary: 16-17K, 2BHK"**\n` +
            `- **"How many maids in Thane?"**\n` +
            `- **"Show me cooks"**`;
        }
      }

      setMessages((prev) => [...prev, { role: "assistant", content: response }]);
    } catch (err) {
      setMessages((prev) => [...prev, { role: "assistant", content: "❌ Something went wrong. Please try again." }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppLayout>
      <div className="mx-auto flex h-[calc(100vh-8rem)] max-w-3xl flex-col">
        <h2 className="mb-3 text-xl font-bold text-foreground">AI Assistant</h2>

        <Card className="flex flex-1 flex-col overflow-hidden">
          <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-4">
            {messages.map((msg, i) => (
              <div key={i} className={`flex gap-3 ${msg.role === "user" ? "justify-end" : ""}`}>
                {msg.role === "assistant" && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10">
                    <Bot className="h-4 w-4 text-primary" />
                  </div>
                )}
                <div className={`max-w-[85%] rounded-xl px-4 py-3 text-sm ${
                  msg.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-foreground"
                }`}>
                  {msg.role === "assistant" ? (
                    <div className="prose prose-sm max-w-none dark:prose-invert">
                      <ReactMarkdown>{msg.content}</ReactMarkdown>
                    </div>
                  ) : (
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  )}
                </div>
                {msg.role === "user" && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary/10">
                    <User className="h-4 w-4 text-secondary" />
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div className="flex gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                </div>
                <div className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
                  Thinking...
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-border p-3">
            <form
              onSubmit={(e) => { e.preventDefault(); handleSend(); }}
              className="flex gap-2"
            >
              <Input
                placeholder="Type a message or paste lead details..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={loading}
                className="flex-1"
              />
              <Button type="submit" size="icon" disabled={loading || !input.trim()}>
                <Send className="h-4 w-4" />
              </Button>
            </form>
          </div>
        </Card>
      </div>
    </AppLayout>
  );
}
