import { useState, useRef, useEffect, useCallback } from "react";
import AppLayout from "@/components/layout/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Send, Bot, User, Loader2, Check, X, ExternalLink } from "lucide-react";
import { parseMessage } from "@/lib/chatParser";
import { supabase } from "@/integrations/supabase/client";
import { SERVICE_LABELS, ServiceType } from "@/types/maid";
import ReactMarkdown from "react-markdown";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  pendingAction?: PendingAction | null;
  matchResults?: MatchResult[] | null;
}

interface PendingAction {
  type: "add_maid" | "add_client" | "update_maid";
  data: Record<string, any>;
  displayLines: string[];
  entityId?: string; // for updates
}

interface MatchResult {
  id: string;
  name: string;
  services: string[];
  work_area: string;
  salary_expectation: number | null;
  experience_years: number | null;
  work_hours: string;
  matchScore: number;
}

const WELCOME_MSG = `👋 **Welcome to KaamCRM Assistant!**

I understand natural language. Just tell me what you need:

| Role | Examples |
|---|---|
| 📝 **Add** | "Add maid Sunita, phone 9876543210, cook, Andheri, salary 15k" |
| ✏️ **Edit** | "Update maid Sunita phone 9999999999" |
| 🔍 **Match** | Paste a client requirement to see matching maids with scores |
| 📊 **Find** | "How many cooks in Andheri?" or "Find babysitters" |
| 👤 **Client** | "Add client requirement – cook, Thane, 16-17K" |

I'll always **confirm before saving** anything to the database.`;

const INTENT_KEYWORDS = {
  add_maid: ["add maid", "register maid", "new maid", "maid register", "maid add"],
  add_client: ["add client", "new client", "client requirement", "new requirement", "add requirement"],
  find_match: ["find", "match", "search", "show me", "how many", "list", "suggest", "requirement"],
  update: ["update", "edit", "change", "modify", "correct"],
};

function detectIntent(text: string): "add_maid" | "add_client" | "find_match" | "update" | "auto" {
  const lower = text.toLowerCase();
  for (const [intent, keywords] of Object.entries(INTENT_KEYWORDS)) {
    if (keywords.some((k) => lower.includes(k))) return intent as any;
  }
  return "auto";
}

function computeMatchScore(
  maid: any,
  services: ServiceType[],
  location: string | undefined,
  budgetMax: number | undefined,
  hours: string | undefined
): number {
  let score = 0;
  let total = 0;

  // Service match (40%)
  if (services.length > 0) {
    total += 40;
    const matched = services.filter((s) => maid.services?.includes(s)).length;
    score += (matched / services.length) * 40;
  }

  // Location match (25%)
  if (location) {
    total += 25;
    if (maid.work_area?.toLowerCase().includes(location.toLowerCase())) score += 25;
  }

  // Salary match (25%)
  if (budgetMax && maid.salary_expectation) {
    total += 25;
    if (maid.salary_expectation <= budgetMax) score += 25;
    else if (maid.salary_expectation <= budgetMax * 1.2) score += 15;
  }

  // Hours match (10%)
  if (hours) {
    total += 10;
    if (maid.work_hours === hours) score += 10;
  }

  return total > 0 ? Math.round((score / total) * 100) : 50;
}

export default function ChatAssistant() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: "assistant", content: WELCOME_MSG },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const handleConfirm = useCallback(async (msgIndex: number) => {
    const msg = messages[msgIndex];
    if (!msg.pendingAction) return;

    setLoading(true);
    const { type, data, entityId } = msg.pendingAction;

    try {
      let error: any = null;
      if (type === "add_maid") {
        const res = await supabase.from("maids").insert({
          name: data.name,
          phone: data.phone,
          age: data.age,
          services: data.services || [],
          work_area: data.work_area || "Not specified",
          current_address: data.current_address || "Not specified",
          salary_expectation: data.salary_expectation,
          experience_years: data.experience_years,
        });
        error = res.error;
      } else if (type === "add_client") {
        const res = await supabase.from("clients").insert({
          client_name: data.client_name || "Unknown Client",
          phone: data.phone || "0000000000",
          location: data.location || "Not specified",
          services_needed: data.services_needed || [],
          budget_min: data.budget_min || 0,
          budget_max: data.budget_max || 0,
          hours_needed: data.hours_needed || "8",
          timing: data.timing,
          bhk: data.bhk,
        });
        error = res.error;
      } else if (type === "update_maid" && entityId) {
        const res = await supabase.from("maids").update(data).eq("id", entityId);
        error = res.error;
      }

      // Clear pending action and add confirmation message
      setMessages((prev) =>
        prev.map((m, i) =>
          i === msgIndex ? { ...m, pendingAction: null } : m
        ).concat({
          role: "assistant",
          content: error
            ? `⚠️ Error: ${error.message}`
            : `✅ **Done!** ${type === "add_maid" ? `Maid "${data.name}" saved.` : type === "add_client" ? `Client requirement saved.` : `Record updated.`}`,
        })
      );

      if (!error) {
        toast({
          title: type === "add_maid" ? "Maid Added" : type === "add_client" ? "Client Added" : "Updated",
          description: "Saved via chat assistant",
        });
      }
    } catch {
      setMessages((prev) => [...prev, { role: "assistant", content: "❌ Something went wrong." }]);
    } finally {
      setLoading(false);
    }
  }, [messages, toast]);

  const handleCancel = useCallback((msgIndex: number) => {
    setMessages((prev) =>
      prev.map((m, i) =>
        i === msgIndex ? { ...m, pendingAction: null } : m
      ).concat({
        role: "assistant",
        content: "❌ Cancelled. No changes were made to the database.",
      })
    );
  }, []);

  const handleSend = async () => {
    const text = input.trim();
    if (!text) return;

    setMessages((prev) => [...prev, { role: "user", content: text }]);
    setInput("");
    setLoading(true);

    try {
      const intent = detectIntent(text);
      const parsed = parseMessage(text);

      // ── ADD MAID (with confirmation) ──
      if (intent === "add_maid" || (intent === "auto" && parsed.type === "maid" && parsed.confidence >= 0.3)) {
        const maidData = parsed.data as any;
        if (maidData?.name && maidData?.phone) {
          const lines: string[] = [];
          if (maidData.name) lines.push(`**Name:** ${maidData.name}`);
          if (maidData.phone) lines.push(`**Phone:** ${maidData.phone}`);
          if (maidData.age) lines.push(`**Age:** ${maidData.age}`);
          if (maidData.services?.length) lines.push(`**Services:** ${maidData.services.map((s: ServiceType) => SERVICE_LABELS[s]).join(", ")}`);
          if (maidData.work_area) lines.push(`**Area:** ${maidData.work_area}`);
          if (maidData.salary_expectation) lines.push(`**Salary:** ₹${maidData.salary_expectation.toLocaleString()}`);

          setMessages((prev) => [...prev, {
            role: "assistant",
            content: `## 📝 Add Maid — Confirm Details\n\nI extracted the following:\n\n${lines.map(l => `- ${l}`).join("\n")}\n\n**Save this maid to the database?**`,
            pendingAction: { type: "add_maid", data: maidData, displayLines: lines },
          }]);
        } else {
          setMessages((prev) => [...prev, {
            role: "assistant",
            content: `## 📝 Add Maid\n\nPlease provide at least **name** and **phone**:\n\n> "Add maid Sunita, phone 9876543210, cook, Andheri, salary 15k"`,
          }]);
        }

      // ── ADD CLIENT (with confirmation) ──
      } else if (intent === "add_client" || (intent === "auto" && parsed.type === "client" && parsed.confidence >= 0.3)) {
        const clientData = parsed.data as any;
        if (clientData?.location || clientData?.services_needed?.length) {
          const lines: string[] = [];
          if (clientData.client_name) lines.push(`**Client:** ${clientData.client_name}`);
          if (clientData.location) lines.push(`**Location:** ${clientData.location}`);
          if (clientData.services_needed?.length) lines.push(`**Services:** ${clientData.services_needed.map((s: ServiceType) => SERVICE_LABELS[s]).join(", ")}`);
          if (clientData.budget_min || clientData.budget_max) lines.push(`**Budget:** ₹${(clientData.budget_min || 0).toLocaleString()} - ₹${(clientData.budget_max || 0).toLocaleString()}`);
          if (clientData.timing) lines.push(`**Timing:** ${clientData.timing}`);
          if (clientData.bhk) lines.push(`**BHK:** ${clientData.bhk}`);

          setMessages((prev) => [...prev, {
            role: "assistant",
            content: `## 👤 Add Client — Confirm Details\n\n${lines.map(l => `- ${l}`).join("\n")}\n\n**Save this client requirement?**`,
            pendingAction: { type: "add_client", data: clientData, displayLines: lines },
          }]);
        } else {
          setMessages((prev) => [...prev, {
            role: "assistant",
            content: `## 👤 Add Client\n\nPlease provide requirement details:\n\n> "Requirement – Household + cooking, Location: Dindoshi, Salary: 16-17K, 9 AM to 6 PM, 2BHK"`,
          }]);
        }

      // ── UPDATE (with confirmation) ──
      } else if (intent === "update") {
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
              const lines = Object.entries(updates).map(([k, v]) => `**${k.replace("_", " ")}:** ${v}`);
              setMessages((prev) => [...prev, {
                role: "assistant",
                content: `## ✏️ Update "${maid.name}" — Confirm\n\nChanges:\n${lines.map(l => `- ${l}`).join("\n")}\n\n**Apply these changes?**`,
                pendingAction: { type: "update_maid", data: updates, displayLines: lines, entityId: maid.id },
              }]);
            } else {
              setMessages((prev) => [...prev, {
                role: "assistant",
                content: `Found **${maid.name}** (${maid.phone}). What would you like to update?\n\n- Phone: "update maid ${maid.name} phone 9876543210"\n- Salary: "update maid ${maid.name} salary 15000"\n- Area: "update maid ${maid.name} area Andheri"`,
              }]);
            }
          } else {
            setMessages((prev) => [...prev, {
              role: "assistant",
              content: `❌ No maid found with name "${nameMatch[1].trim()}". Please check the spelling.`,
            }]);
          }
        } else {
          setMessages((prev) => [...prev, {
            role: "assistant",
            content: `## ✏️ Update\n\nSpecify who to update:\n- "Update maid [name] phone [number]"\n- "Update maid [name] salary [amount]"\n- "Update maid [name] area [location]"`,
          }]);
        }

      // ── FIND / MATCH — show table with scores ──
      } else if (intent === "find_match" || parsed.type === "query" || parsed.type === "client") {
        const { data: maids } = await supabase.from("maids").select("*");
        const allMaids = maids || [];
        const lower = text.toLowerCase();

        // Detect services from text
        const services = Object.entries(SERVICE_LABELS).filter(([, label]) =>
          lower.includes(label.toLowerCase().split(" ")[0].toLowerCase())
        ).map(([k]) => k as ServiceType);

        // Also use parsed services
        const parsedServices = (parsed.data as any)?.services_needed || (parsed.data as any)?.services || [];
        const allServices = [...new Set([...services, ...parsedServices])] as ServiceType[];

        const { MUMBAI_AREAS } = await import("@/data/serviceSkills");
        const area = MUMBAI_AREAS.find((a: string) => lower.includes(a.toLowerCase()));
        const parsedLocation = (parsed.data as any)?.location || (parsed.data as any)?.work_area || area;

        const salary = (parsed.data as any)?.budget_max || (parsed.data as any)?.salary_expectation;
        const hours = (parsed.data as any)?.hours_needed;

        // "How many" → simple count
        if (lower.includes("how many")) {
          let filtered = allMaids;
          let qualifier = "total";

          if (allServices.length > 0) {
            filtered = filtered.filter((m) => allServices.some((s) => m.services?.includes(s)));
            qualifier = allServices.map((s) => SERVICE_LABELS[s]).join(", ");
          }
          if (parsedLocation) {
            filtered = filtered.filter((m) => m.work_area?.toLowerCase().includes(parsedLocation.toLowerCase()));
            qualifier += ` in ${parsedLocation}`;
          }

          setMessages((prev) => [...prev, {
            role: "assistant",
            content: `📊 You have **${filtered.length}** maids for ${qualifier} (out of ${allMaids.length} total).`,
          }]);
        } else {
          // Match with scores → table
          let scored: MatchResult[] = allMaids.map((m) => ({
            id: m.id,
            name: m.name,
            services: m.services || [],
            work_area: m.work_area,
            salary_expectation: m.salary_expectation,
            experience_years: m.experience_years,
            work_hours: m.work_hours,
            matchScore: computeMatchScore(m, allServices, parsedLocation, salary, hours),
          }));

          // Filter: at least some relevance
          if (allServices.length > 0) {
            scored = scored.filter((m) => allServices.some((s) => m.services.includes(s)));
          }
          if (parsedLocation) {
            const locLower = parsedLocation.toLowerCase();
            const exactMatch = scored.filter((m) => m.work_area?.toLowerCase().includes(locLower));
            if (exactMatch.length > 0) scored = exactMatch;
          }

          scored.sort((a, b) => b.matchScore - a.matchScore);
          const top = scored.slice(0, 10);

          const total = allMaids.length;
          const matching = scored.length;
          const avgScore = matching > 0 ? Math.round(scored.reduce((s, m) => s + m.matchScore, 0) / matching) : 0;

          let content = `## 📊 Match Results\n\n`;
          content += `**${matching}** matching profiles out of ${total} total`;
          if (allServices.length) content += ` | Services: ${allServices.map((s) => SERVICE_LABELS[s]).join(", ")}`;
          if (parsedLocation) content += ` | Location: ${parsedLocation}`;
          if (salary) content += ` | Budget: ₹${salary.toLocaleString()}`;
          content += `\n\n`;

          content += `**Fulfillment Probability:** `;
          if (avgScore >= 75) content += `🟢 **High (${avgScore}%)**\n\n`;
          else if (avgScore >= 40) content += `🟡 **Medium (${avgScore}%)**\n\n`;
          else content += `🔴 **Low (${avgScore}%)**\n\n`;

          if (matching === 0) {
            content += `⚠️ No matches found. Try expanding location or adjusting budget.`;
          }

          setMessages((prev) => [...prev, {
            role: "assistant",
            content,
            matchResults: top.length > 0 ? top : null,
          }]);
        }

      // ── KNOWLEDGE BASE / UNKNOWN ──
      } else {
        const { data: kbArticles } = await supabase.from("knowledge_base").select("*");
        const lower2 = text.toLowerCase();
        const matched = kbArticles?.filter((a) =>
          a.title.toLowerCase().includes(lower2) || a.content.toLowerCase().includes(lower2.substring(0, 20))
        );

        if (matched && matched.length > 0) {
          let response = `## 📚 From Knowledge Base\n\n`;
          matched.forEach((a) => { response += `### ${a.title}\n${a.content}\n\n`; });
          setMessages((prev) => [...prev, { role: "assistant", content: response }]);
        } else {
          setMessages((prev) => [...prev, {
            role: "assistant",
            content: `🤔 I'm not sure what you'd like to do. Try:\n\n| Command | Example |\n|---|---|\n| **Add maid** | "Add maid Sunita, phone 9876543210, cook" |\n| **Add client** | "Add client – Household, Dindoshi, 16-17K" |\n| **Find** | "Find cooks in Thane" |\n| **Match** | Paste a requirement to see matching maids |\n| **Update** | "Update maid Sunita phone 9999999999" |`,
          }]);
        }
      }
    } catch {
      setMessages((prev) => [...prev, { role: "assistant", content: "❌ Something went wrong. Please try again." }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppLayout>
      <div className="mx-auto flex h-[calc(100vh-8rem)] max-w-4xl flex-col">
        <h2 className="mb-3 text-xl font-bold text-foreground">AI Assistant</h2>

        <Card className="flex flex-1 flex-col overflow-hidden">
          <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-4">
            {messages.map((msg, i) => (
              <div key={i}>
                <div className={`flex gap-3 ${msg.role === "user" ? "justify-end" : ""}`}>
                  {msg.role === "assistant" && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10">
                      <Bot className="h-4 w-4 text-primary" />
                    </div>
                  )}
                  <div className={`max-w-[90%] rounded-xl px-4 py-3 text-sm ${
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

                {/* Match results table */}
                {msg.matchResults && msg.matchResults.length > 0 && (
                  <div className="ml-11 mt-3 overflow-x-auto rounded-lg border border-border">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border bg-muted/50">
                          <th className="px-3 py-2 text-left font-medium text-muted-foreground">#</th>
                          <th className="px-3 py-2 text-left font-medium text-muted-foreground">Name</th>
                          <th className="px-3 py-2 text-left font-medium text-muted-foreground">Services</th>
                          <th className="px-3 py-2 text-left font-medium text-muted-foreground">Location</th>
                          <th className="px-3 py-2 text-right font-medium text-muted-foreground">Salary</th>
                          <th className="px-3 py-2 text-center font-medium text-muted-foreground">Match %</th>
                          <th className="px-3 py-2 text-center font-medium text-muted-foreground">Profile</th>
                        </tr>
                      </thead>
                      <tbody>
                        {msg.matchResults.map((m, idx) => (
                          <tr key={m.id} className="border-b border-border last:border-0 hover:bg-muted/30">
                            <td className="px-3 py-2 text-muted-foreground">{idx + 1}</td>
                            <td className="px-3 py-2 font-medium">{m.name}</td>
                            <td className="px-3 py-2">
                              <div className="flex flex-wrap gap-1">
                                {m.services.slice(0, 3).map((s) => (
                                  <Badge key={s} variant="secondary" className="text-[10px]">
                                    {SERVICE_LABELS[s as ServiceType] || s}
                                  </Badge>
                                ))}
                              </div>
                            </td>
                            <td className="px-3 py-2 text-muted-foreground">{m.work_area}</td>
                            <td className="px-3 py-2 text-right">₹{m.salary_expectation?.toLocaleString() || "N/A"}</td>
                            <td className="px-3 py-2 text-center">
                              <Badge
                                variant={m.matchScore >= 75 ? "default" : m.matchScore >= 40 ? "secondary" : "outline"}
                                className={`text-xs ${m.matchScore >= 75 ? "bg-green-600" : m.matchScore >= 40 ? "bg-yellow-500 text-black" : ""}`}
                              >
                                {m.matchScore}%
                              </Badge>
                            </td>
                            <td className="px-3 py-2 text-center">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 w-7 p-0"
                                onClick={() => navigate(`/maid/${m.id}`)}
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Confirmation buttons */}
                {msg.pendingAction && (
                  <div className="ml-11 mt-2 flex gap-2">
                    <Button
                      size="sm"
                      onClick={() => handleConfirm(i)}
                      disabled={loading}
                      className="gap-1.5"
                    >
                      <Check className="h-3.5 w-3.5" /> Yes, Save
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleCancel(i)}
                      disabled={loading}
                      className="gap-1.5"
                    >
                      <X className="h-3.5 w-3.5" /> Cancel
                    </Button>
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
            {[
              "Add maid",
              "Add client",
              "Find cooks",
              "How many maids?",
              "Match requirement – Household, Thane, 15-18K",
            ].map((q) => (
              <Badge
                key={q}
                variant="outline"
                className="cursor-pointer text-[10px] hover:bg-accent"
                onClick={() => setInput(q)}
              >
                {q}
              </Badge>
            ))}
          </div>

          <div className="border-t border-border p-3">
            <form onSubmit={(e) => { e.preventDefault(); handleSend(); }} className="flex gap-2">
              <Input
                placeholder="Type a message or paste requirement details..."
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
