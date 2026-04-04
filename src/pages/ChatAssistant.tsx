import { useState, useRef, useEffect } from "react";
import AppLayout from "@/components/layout/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Send, Bot, User, Loader2 } from "lucide-react";
import { parseMessage, generateMatchResponse } from "@/lib/chatParser";
import { supabase } from "@/integrations/supabase/client";
import { SERVICE_LABELS, ServiceType } from "@/types/maid";
import ReactMarkdown from "react-markdown";
import { useToast } from "@/hooks/use-toast";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  actions?: { label: string; action: string }[];
}

const WELCOME_MSG = `👋 **Welcome to KaamCRM Assistant!**

I can help you with:
- 📝 **Add a maid** — Type "add maid" or paste maid details
- 👤 **Add a client** — Type "add client" or paste requirement
- 🔍 **Find/Match** — "find cook in Andheri" or "match requirement"
- ✏️ **Update details** — "update maid Sunita phone 9876543210"
- 📊 **Reports** — "how many maids?", "show cooks"
- 📚 **Company info** — Ask about policies

**Quick actions:** Just tell me what you want to do!`;

const INTENT_KEYWORDS = {
  add_maid: ["add maid", "register maid", "new maid", "maid register", "maid add"],
  add_client: ["add client", "new client", "client requirement", "new requirement", "add requirement"],
  find_match: ["find", "match", "search", "show me", "how many", "list", "suggest"],
  update: ["update", "edit", "change", "modify", "correct"],
};

function detectIntent(text: string): "add_maid" | "add_client" | "find_match" | "update" | "auto" {
  const lower = text.toLowerCase();
  for (const [intent, keywords] of Object.entries(INTENT_KEYWORDS)) {
    if (keywords.some((k) => lower.includes(k))) return intent as any;
  }
  return "auto";
}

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
      const intent = detectIntent(text);
      const parsed = parseMessage(text);
      let response = "";

      if (intent === "add_maid" || (intent === "auto" && parsed.type === "maid" && parsed.confidence >= 0.3)) {
        const maidData = parsed.data as any;
        response = `## 📝 Adding Maid\n\n`;

        if (maidData?.name && maidData?.phone) {
          response += `I extracted:\n`;
          if (maidData.name) response += `- **Name:** ${maidData.name}\n`;
          if (maidData.phone) response += `- **Phone:** ${maidData.phone}\n`;
          if (maidData.age) response += `- **Age:** ${maidData.age}\n`;
          if (maidData.services?.length) response += `- **Services:** ${maidData.services.map((s: ServiceType) => SERVICE_LABELS[s]).join(", ")}\n`;
          if (maidData.work_area) response += `- **Area:** ${maidData.work_area}\n`;
          if (maidData.salary_expectation) response += `- **Salary:** ₹${maidData.salary_expectation.toLocaleString()}\n`;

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
            response += `\n⚠️ Error: ${error.message}`;
          } else {
            response += `\n✅ **Saved!** View in [Maid Directory](/maids).`;
            toast({ title: "Maid Added", description: `${maidData.name} saved via chat` });
          }
        } else {
          response += `Please provide maid details in this format:\n\n`;
          response += `> **Name:** Sunita, **Phone:** 9876543210, **cook**, **Andheri**, **Salary:** 15000\n\n`;
          response += `Or type naturally: "Register maid Sunita, phone 9876543210, cook in Andheri, salary 15k"`;
        }

      } else if (intent === "add_client" || (intent === "auto" && parsed.type === "client" && parsed.confidence >= 0.3)) {
        const clientData = parsed.data as any;
        response = `## 👤 Adding Client Requirement\n\n`;

        if (clientData?.location || clientData?.services_needed?.length) {
          if (clientData.client_name) response += `- **Client:** ${clientData.client_name}\n`;
          if (clientData.location) response += `- **Location:** ${clientData.location}\n`;
          if (clientData.services_needed?.length) response += `- **Services:** ${clientData.services_needed.map((s: ServiceType) => SERVICE_LABELS[s]).join(", ")}\n`;
          if (clientData.budget_min || clientData.budget_max) response += `- **Budget:** ₹${(clientData.budget_min || 0).toLocaleString()} - ₹${(clientData.budget_max || 0).toLocaleString()}\n`;
          if (clientData.timing) response += `- **Timing:** ${clientData.timing}\n`;
          if (clientData.bhk) response += `- **BHK:** ${clientData.bhk}\n`;

          const { error } = await supabase.from("clients").insert({
            client_name: clientData.client_name || "Unknown Client",
            phone: clientData.phone || "0000000000",
            location: clientData.location || "Not specified",
            services_needed: clientData.services_needed || [],
            budget_min: clientData.budget_min || 0,
            budget_max: clientData.budget_max || 0,
            hours_needed: clientData.hours_needed || "8",
            timing: clientData.timing,
            bhk: clientData.bhk,
          });

          if (!error) {
            response += `\n✅ **Client requirement saved!**\n\n`;
            toast({ title: "Client Added", description: "Requirement saved via chat" });
          }

          // Show matching analysis
          const { data: maids } = await supabase.from("maids").select("*");
          if (maids && maids.length > 0) {
            response += `---\n\n`;
            response += generateMatchResponse(clientData.services_needed || [], clientData.location, clientData.budget_max, maids);
          }
        } else {
          response += `Please provide requirement details like:\n\n`;
          response += `> Requirement – Household + cooking, Location: Dindoshi, Salary: 16-17K, 9 AM to 6 PM, 2BHK`;
        }

      } else if (intent === "update") {
        response = `## ✏️ Update Details\n\n`;
        response += `To update a maid or client, please specify:\n\n`;
        response += `- **"Update maid [name] phone [new number]"**\n`;
        response += `- **"Update maid [name] salary [amount]"**\n`;
        response += `- **"Update maid [name] area [location]"**\n\n`;

        // Try to find the entity to update
        const nameMatch = text.match(/(?:maid|client)\s+([A-Za-z\s]+?)(?:\s+phone|\s+salary|\s+area|\s*$)/i);
        if (nameMatch) {
          const searchName = nameMatch[1].trim().toLowerCase();
          const { data: foundMaids } = await supabase.from("maids").select("id, name, phone").ilike("name", `%${searchName}%`);

          if (foundMaids && foundMaids.length > 0) {
            const maid = foundMaids[0];
            const updates: Record<string, any> = {};
            const phoneMatch = text.match(/phone\s*:?\s*(\d{10})/i);
            const salaryMatch = text.match(/salary\s*:?\s*(\d+)/i);
            const areaMatch = text.match(/area\s*:?\s*([A-Za-z\s]+)/i);

            if (phoneMatch) updates.phone = phoneMatch[1];
            if (salaryMatch) updates.salary_expectation = parseInt(salaryMatch[1]);
            if (areaMatch) updates.work_area = areaMatch[1].trim();

            if (Object.keys(updates).length > 0) {
              const { error } = await supabase.from("maids").update(updates).eq("id", maid.id);
              if (!error) {
                response = `## ✅ Updated ${maid.name}\n\n`;
                Object.entries(updates).forEach(([k, v]) => {
                  response += `- **${k.replace("_", " ")}:** ${v}\n`;
                });
              } else {
                response += `⚠️ Error: ${error.message}`;
              }
            } else {
              response += `Found **${maid.name}** (${maid.phone}). What would you like to update?`;
            }
          } else {
            response += `❌ No maid found with name "${nameMatch[1].trim()}". Please check the name.`;
          }
        }

      } else if (intent === "find_match" || parsed.type === "query") {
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

          const { MUMBAI_AREAS } = await import("@/data/serviceSkills");
          const area = MUMBAI_AREAS.find(a => lower.includes(a.toLowerCase()));
          if (area) {
            count = allMaids.filter(m => m.work_area?.toLowerCase().includes(area.toLowerCase())).length;
            qualifier += ` in ${area}`;
          }

          response = `📊 You have **${count}** maids for ${qualifier}.`;
        } else {
          const { MUMBAI_AREAS } = await import("@/data/serviceSkills");
          const area = MUMBAI_AREAS.find(a => lower.includes(a.toLowerCase()));
          response = generateMatchResponse(services, area, undefined, allMaids);
        }

      } else {
        // Knowledge base or unknown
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
          response = `🤔 I'm not sure what you'd like to do. Here are some things I can help with:\n\n`;
          response += `| Command | Example |\n|---|---|\n`;
          response += `| **Add maid** | "Add maid Sunita, phone 9876543210, cook, Andheri" |\n`;
          response += `| **Add client** | "Add client requirement - Household, Dindoshi, 16-17K" |\n`;
          response += `| **Find maids** | "Find cooks in Thane" or "How many maids in Andheri?" |\n`;
          response += `| **Update** | "Update maid Sunita phone 9999999999" |\n`;
          response += `| **Match** | Paste a requirement to see matching maids |\n`;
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
                  msg.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"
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
                <div className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">Thinking...</div>
              </div>
            )}
          </div>

          {/* Quick action badges */}
          <div className="border-t border-border px-3 pt-2 flex flex-wrap gap-1.5">
            {["Add maid", "Add client", "Find cooks", "How many maids?", "Match requirement"].map((q) => (
              <Badge
                key={q}
                variant="outline"
                className="cursor-pointer text-[10px] hover:bg-accent"
                onClick={() => { setInput(q); }}
              >
                {q}
              </Badge>
            ))}
          </div>

          <div className="border-t border-border p-3">
            <form onSubmit={(e) => { e.preventDefault(); handleSend(); }} className="flex gap-2">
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
