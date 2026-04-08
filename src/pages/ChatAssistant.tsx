import { useState, useRef, useEffect, useCallback } from "react";
import AppLayout from "@/components/layout/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Send, Bot, User, Loader2, Check, X, ExternalLink, ChevronDown, ChevronUp } from "lucide-react";
import { parseMessage } from "@/lib/chatParser";
import { supabase } from "@/integrations/supabase/client";
import { SERVICE_LABELS, ServiceType } from "@/types/maid";
import ReactMarkdown from "react-markdown";
import { useToast } from "@/hooks/use-toast";
import { logActivity } from "@/lib/activityLogger";

type ChatAction = "find_maid" | "find_client" | "add_maid" | "add_client" | "edit_maid" | "edit_client";

const ACTION_LABELS: Record<ChatAction, string> = {
  find_maid: "🔍 Find Matching Maid",
  find_client: "🔍 Find Matching Client",
  add_maid: "📝 Add Maid Data",
  add_client: "👤 Add Client Data",
  edit_maid: "✏️ Edit Maid Data",
  edit_client: "✏️ Edit Client Data",
};

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  pendingAction?: PendingAction | null;
  matchResults?: MatchResult[] | null;
  actionUsed?: string;
}

interface PendingAction {
  type: "add_maid" | "add_client" | "update_maid" | "update_client";
  data: Record<string, any>;
  displayLines: string[];
  entityId?: string;
}

interface MatchResult {
  id: string;
  name: string;
  services: string[];
  work_area: string;
  salary_expectation: number | null;
  experience_years: number | null;
  work_hours: string;
  skills: Record<string, string[]>;
  languages: string[];
  matchScore: number;
  matchBreakdown?: string;
}

const WELCOME_MSG = `🧞 **Hi there! 👋**

I'm your **Genie Assistant** — I can do everything for you, just tell me!

| Action | Example |
|---|---|
| 🔍 **Find Maid** | "cook in Andheri, budget 15k" |
| 🔍 **Find Client** | "need a client looking for babysitter" |
| 📝 **Add Maid** | "Sunita, 9876543210, cook, Andheri, 15k" |
| 👤 **Add Client** | "Household + cooking, Dindoshi, 16-17K" |
| ✏️ **Edit Maid** | "Update Sunita phone 9999999999" |
| ✏️ **Edit Client** | "Update Sharma budget 20000" |

Select an action from the dropdown below and type away! I'll always **confirm before saving**.`;

function loadPersistedMessages(): ChatMessage[] {
  try {
    const saved = sessionStorage.getItem("kaamvali_chat");
    if (saved) return JSON.parse(saved);
  } catch {}
  return [{ role: "assistant", content: WELCOME_MSG }];
}

function persistMessages(msgs: ChatMessage[]) {
  try {
    sessionStorage.setItem("kaamvali_chat", JSON.stringify(msgs));
  } catch {}
}

function computeMatchScore(
  maid: any,
  services: ServiceType[],
  location: string | undefined,
  budgetMax: number | undefined,
  hours: string | undefined
): { score: number; breakdown: string } {
  let score = 0;
  let total = 0;
  const parts: string[] = [];

  if (services.length > 0) {
    total += 40;
    const matched = services.filter((s) => maid.services?.includes(s)).length;
    const s = Math.round((matched / services.length) * 40);
    score += s;
    parts.push(`Service: ${matched}/${services.length}`);
  }

  if (location) {
    total += 25;
    const maidAreas = (maid.work_area || "").toLowerCase();
    const match = maidAreas.includes(location.toLowerCase());
    if (match) { score += 25; parts.push("Location: ✅"); }
    else parts.push("Location: ❌");
  }

  if (budgetMax && maid.salary_expectation) {
    total += 25;
    if (maid.salary_expectation <= budgetMax) { score += 25; parts.push("Salary: ✅ within budget"); }
    else if (maid.salary_expectation <= budgetMax * 1.2) { score += 15; parts.push("Salary: ⚠️ slightly over"); }
    else parts.push("Salary: ❌ over budget");
  }

  if (hours) {
    total += 10;
    if (maid.work_hours === hours || parseInt(maid.work_hours) >= parseInt(hours)) { score += 10; parts.push("Hours: ✅"); }
    else parts.push("Hours: ❌");
  }

  const pct = total > 0 ? Math.round((score / total) * 100) : 50;
  return { score: pct, breakdown: parts.join(" | ") };
}

function ExpandableMatchRow({ m, idx }: { m: MatchResult; idx: number }) {
  const [expanded, setExpanded] = useState(false);
  const allSkills = Object.entries(m.skills || {}).flatMap(([svc, skills]) =>
    (skills || []).map((s) => `${SERVICE_LABELS[svc as ServiceType] || svc}: ${s}`)
  );

  return (
    <>
      <tr
        className="border-b border-border last:border-0 hover:bg-muted/30 cursor-pointer"
        onClick={() => setExpanded(!expanded)}
      >
        <td className="px-3 py-2 text-muted-foreground">{idx + 1}</td>
        <td className="px-3 py-2 font-medium whitespace-nowrap">{m.name}</td>
        <td className="px-3 py-2 text-muted-foreground">
          <div className="flex flex-wrap gap-0.5">
            {(m.work_area || "").split(",").slice(0, 2).map((a) => (
              <Badge key={a.trim()} variant="outline" className="text-[9px]">{a.trim()}</Badge>
            ))}
          </div>
        </td>
        <td className="px-3 py-2 text-right whitespace-nowrap">₹{m.salary_expectation?.toLocaleString() || "N/A"}</td>
        <td className="px-3 py-2">
          <div className="flex flex-wrap gap-1 max-w-[120px]">
            {m.services.slice(0, 2).map((s) => (
              <Badge key={s} variant="secondary" className="text-[9px]">
                {SERVICE_LABELS[s as ServiceType] || s}
              </Badge>
            ))}
          </div>
        </td>
        <td className="px-3 py-2 text-center">
          <Badge
            variant={m.matchScore >= 75 ? "default" : m.matchScore >= 40 ? "secondary" : "outline"}
            className={`text-xs ${m.matchScore >= 75 ? "bg-green-600" : m.matchScore >= 40 ? "bg-yellow-500 text-black" : ""}`}
          >
            {m.matchScore}%
          </Badge>
        </td>
        <td className="px-3 py-2 text-[10px] text-muted-foreground max-w-[130px] truncate">{m.matchBreakdown || "—"}</td>
        <td className="px-3 py-2 text-center">
          <div className="flex items-center gap-1">
            <a href={`/maid/${m.id}`} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
              <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                <ExternalLink className="h-3.5 w-3.5" />
              </Button>
            </a>
            {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </div>
        </td>
      </tr>
      {expanded && (
        <tr className="bg-muted/20">
          <td colSpan={8} className="px-4 py-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              <div><span className="text-muted-foreground">Experience:</span> {m.experience_years || 0} years</div>
              <div><span className="text-muted-foreground">Hours:</span> {m.work_hours === "24" ? "24 (Live-in)" : `${m.work_hours} hrs`}</div>
              <div><span className="text-muted-foreground">Languages:</span> {m.languages?.join(", ") || "N/A"}</div>
              <div className="col-span-2 sm:col-span-3">
                <span className="text-muted-foreground">All Areas:</span>{" "}
                <span className="flex flex-wrap gap-1 mt-1">
                  {(m.work_area || "").split(",").map((a) => (
                    <Badge key={a.trim()} variant="outline" className="text-[9px]">{a.trim()}</Badge>
                  ))}
                </span>
              </div>
              {allSkills.length > 0 && (
                <div className="col-span-2 sm:col-span-3">
                  <span className="text-muted-foreground">Skills:</span>{" "}
                  <span className="flex flex-wrap gap-1 mt-1">
                    {allSkills.slice(0, 8).map((s) => (
                      <Badge key={s} variant="secondary" className="text-[9px]">{s}</Badge>
                    ))}
                    {allSkills.length > 8 && <span className="text-muted-foreground">+{allSkills.length - 8} more</span>}
                  </span>
                </div>
              )}
              <div className="col-span-2 sm:col-span-3">
                <span className="text-muted-foreground">Match Breakdown:</span> {m.matchBreakdown}
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

export default function ChatAssistant() {
  const [messages, setMessages] = useState<ChatMessage[]>(loadPersistedMessages);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedAction, setSelectedAction] = useState<ChatAction>("find_maid");
  const scrollRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    persistMessages(messages);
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
          name: data.name, phone: data.phone, age: data.age,
          services: data.services || [], work_area: data.work_area || "Not specified",
          current_address: data.current_address || "Not specified",
          salary_expectation: data.salary_expectation, experience_years: data.experience_years,
        });
        error = res.error;
        if (!error) logActivity("maid_added", `Added maid "${data.name}" via chat`, "maid");
      } else if (type === "add_client") {
        const res = await supabase.from("clients").insert({
          client_name: data.client_name || "Unknown Client", phone: data.phone || "0000000000",
          location: data.location || "Not specified", services_needed: data.services_needed || [],
          budget_min: data.budget_min || 0, budget_max: data.budget_max || 0,
          hours_needed: data.hours_needed || "8", timing: data.timing, bhk: data.bhk,
        });
        error = res.error;
        if (!error) logActivity("client_added", `Added client "${data.client_name}" via chat`, "client");
      } else if (type === "update_maid" && entityId) {
        const res = await supabase.from("maids").update(data as any).eq("id", entityId);
        error = res.error;
        if (!error) logActivity("maid_edited", `Edited maid via chat`, "maid", entityId);
      } else if (type === "update_client" && entityId) {
        const res = await supabase.from("clients").update(data as any).eq("id", entityId);
        error = res.error;
        if (!error) logActivity("client_edited", `Edited client via chat`, "client", entityId);
      }

      setMessages((prev) =>
        prev.map((m, i) => i === msgIndex ? { ...m, pendingAction: null } : m).concat({
          role: "assistant",
          content: error
            ? `⚠️ Error: ${error.message}`
            : `✅ **Done!** ${type === "add_maid" ? `Maid "${data.name}" saved.` : type === "add_client" ? `Client requirement saved.` : `Record updated.`}`,
        })
      );

      if (!error) toast({ title: "Saved", description: "Data saved via chat assistant" });
    } catch {
      setMessages((prev) => [...prev, { role: "assistant", content: "❌ Something went wrong." }]);
    } finally { setLoading(false); }
  }, [messages, toast]);

  const handleCancel = useCallback((msgIndex: number) => {
    setMessages((prev) =>
      prev.map((m, i) => i === msgIndex ? { ...m, pendingAction: null } : m)
        .concat({ role: "assistant", content: "❌ Cancelled. No changes made." })
    );
  }, []);

  const handleSend = async () => {
    const text = input.trim();
    if (!text) return;

    setMessages((prev) => [...prev, { role: "user", content: text, actionUsed: ACTION_LABELS[selectedAction] }]);
    setInput("");
    setLoading(true);

    try {
      const parsed = parseMessage(text);
      const action = selectedAction;

      if (action === "add_maid") {
        const maidData = parsed.data as any || {};
        const name = maidData?.name || extractSimpleName(text);
        const phone = maidData?.phone || extractSimplePhone(text);

        if (name && phone) {
          const d = { ...maidData, name, phone };
          const lines = buildLines(d, "maid");
          setMessages((prev) => [...prev, {
            role: "assistant",
            content: `## 📝 Add Maid — Confirm\n\n${lines.map(l => `- ${l}`).join("\n")}\n\n**Save this maid?**`,
            pendingAction: { type: "add_maid", data: d, displayLines: lines },
          }]);
        } else {
          setMessages((prev) => [...prev, {
            role: "assistant",
            content: `Please provide at least **name** and **phone**:\n> "Sunita, 9876543210, cook, Andheri, salary 15k"`,
          }]);
        }
      } else if (action === "add_client") {
        const clientData = parsed.data as any || {};
        const name = clientData?.client_name || extractSimpleName(text);
        const phone = clientData?.phone || extractSimplePhone(text);
        const location = clientData?.location;

        if (name || location || clientData?.services_needed?.length) {
          const d = { ...clientData, client_name: name || clientData.client_name, phone };
          const lines = buildLines(d, "client");
          setMessages((prev) => [...prev, {
            role: "assistant",
            content: `## 👤 Add Client — Confirm\n\n${lines.map(l => `- ${l}`).join("\n")}\n\n**Save this client requirement?**`,
            pendingAction: { type: "add_client", data: d, displayLines: lines },
          }]);
        } else {
          setMessages((prev) => [...prev, {
            role: "assistant",
            content: `Please provide requirement details:\n> "Household + cooking, Dindoshi, 16-17K, 9 AM to 6 PM, 2BHK"`,
          }]);
        }
      } else if (action === "edit_maid") {
        await handleEditMaid(text);
      } else if (action === "edit_client") {
        await handleEditClient(text);
      } else if (action === "find_maid") {
        await handleFindMaid(text, parsed);
      } else if (action === "find_client") {
        await handleFindClient(text, parsed);
      }
    } catch {
      setMessages((prev) => [...prev, { role: "assistant", content: "❌ Something went wrong. Please try again." }]);
    } finally { setLoading(false); }
  };

  const handleEditMaid = async (text: string) => {
    const nameMatch = text.match(/(?:maid\s+)?([A-Za-z\s]{2,25})(?:\s+phone|\s+salary|\s+area|\s*,)/i) ||
                      text.match(/([A-Za-z\s]{2,25})/i);
    if (!nameMatch) {
      setMessages((prev) => [...prev, { role: "assistant", content: `Specify the maid name and field:\n> "Sunita phone 9999999999"` }]);
      return;
    }
    const searchName = nameMatch[1].trim().toLowerCase();
    const { data: foundMaids } = await supabase.from("maids").select("id, name, phone").ilike("name", `%${searchName}%`);

    if (!foundMaids?.length) {
      setMessages((prev) => [...prev, { role: "assistant", content: `❌ No maid found with name "${nameMatch[1].trim()}"` }]);
      return;
    }
    const maid = foundMaids[0];
    const updates: Record<string, any> = {};
    const phoneM = text.match(/phone\s*:?\s*(\d{10})/i);
    const salaryM = text.match(/salary\s*:?\s*(\d+)/i);
    const areaM = text.match(/area\s*:?\s*([A-Za-z\s]+?)(?:,|$)/i);

    if (phoneM) updates.phone = phoneM[1];
    if (salaryM) updates.salary_expectation = parseInt(salaryM[1]);
    if (areaM) updates.work_area = areaM[1].trim();

    if (Object.keys(updates).length > 0) {
      const lines = Object.entries(updates).map(([k, v]) => `**${k.replace("_", " ")}:** ${v}`);
      setMessages((prev) => [...prev, {
        role: "assistant",
        content: `## ✏️ Update "${maid.name}" — Confirm\n\n${lines.map(l => `- ${l}`).join("\n")}\n\n**Apply?**`,
        pendingAction: { type: "update_maid", data: updates, displayLines: lines, entityId: maid.id },
      }]);
    } else {
      setMessages((prev) => [...prev, {
        role: "assistant",
        content: `Found **${maid.name}** (${maid.phone}). What to update?\n- phone 9876543210\n- salary 15000\n- area Andheri`,
      }]);
    }
  };

  const handleEditClient = async (text: string) => {
    const nameMatch = text.match(/(?:client\s+)?([A-Za-z\s]{2,25})(?:\s+phone|\s+budget|\s+location|\s*,)/i) ||
                      text.match(/([A-Za-z\s]{2,25})/i);
    if (!nameMatch) {
      setMessages((prev) => [...prev, { role: "assistant", content: `Specify the client name and field:\n> "Sharma budget 20000"` }]);
      return;
    }
    const searchName = nameMatch[1].trim().toLowerCase();
    const { data: foundClients } = await supabase.from("clients").select("id, client_name, phone").ilike("client_name", `%${searchName}%`);

    if (!foundClients?.length) {
      setMessages((prev) => [...prev, { role: "assistant", content: `❌ No client found with name "${nameMatch[1].trim()}"` }]);
      return;
    }
    const client = foundClients[0];
    const updates: Record<string, any> = {};
    const budgetM = text.match(/budget\s*(?:max)?\s*:?\s*(\d+)/i);
    const locationM = text.match(/location\s*:?\s*([A-Za-z\s]+?)(?:,|$)/i);
    const phoneM = text.match(/phone\s*:?\s*(\d{10})/i);

    if (budgetM) updates.budget_max = parseInt(budgetM[1]);
    if (locationM) updates.location = locationM[1].trim();
    if (phoneM) updates.phone = phoneM[1];

    if (Object.keys(updates).length > 0) {
      const lines = Object.entries(updates).map(([k, v]) => `**${k.replace("_", " ")}:** ${v}`);
      setMessages((prev) => [...prev, {
        role: "assistant",
        content: `## ✏️ Update "${client.client_name}" — Confirm\n\n${lines.map(l => `- ${l}`).join("\n")}\n\n**Apply?**`,
        pendingAction: { type: "update_client", data: updates, displayLines: lines, entityId: client.id },
      }]);
    } else {
      setMessages((prev) => [...prev, {
        role: "assistant",
        content: `Found **${client.client_name}**. What to update?\n- budget 20000\n- location Andheri\n- phone 9876543210`,
      }]);
    }
  };

  const handleFindMaid = async (text: string, parsed: any) => {
    const { data: maids } = await supabase.from("maids").select("*");
    const allMaids = maids || [];
    const lower = text.toLowerCase();

    const services = Object.entries(SERVICE_LABELS).filter(([, label]) =>
      lower.includes(label.toLowerCase().split(" ")[0].toLowerCase())
    ).map(([k]) => k as ServiceType);
    const parsedServices = (parsed.data as any)?.services_needed || (parsed.data as any)?.services || [];
    const allServices = [...new Set([...services, ...parsedServices])] as ServiceType[];

    const { MUMBAI_AREAS } = await import("@/data/serviceSkills");
    const area = MUMBAI_AREAS.find((a: string) => lower.includes(a.toLowerCase()));
    const parsedLocation = (parsed.data as any)?.location || (parsed.data as any)?.work_area || area;
    const salary = (parsed.data as any)?.budget_max || (parsed.data as any)?.salary_expectation;
    const hours = (parsed.data as any)?.hours_needed;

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
      setMessages((prev) => [...prev, { role: "assistant", content: `📊 You have **${filtered.length}** maids for ${qualifier} (out of ${allMaids.length} total).` }]);
      return;
    }

    let scored: MatchResult[] = allMaids.map((m) => {
      const { score, breakdown } = computeMatchScore(m, allServices, parsedLocation, salary, hours);
      return {
        id: m.id, name: m.name, services: m.services || [], work_area: m.work_area,
        salary_expectation: m.salary_expectation, experience_years: m.experience_years,
        work_hours: m.work_hours, skills: m.skills as any || {}, languages: m.languages || [],
        matchScore: score, matchBreakdown: breakdown,
      };
    });

    if (allServices.length > 0) scored = scored.filter((m) => allServices.some((s) => m.services.includes(s)));
    if (parsedLocation) {
      const exact = scored.filter((m) => m.work_area?.toLowerCase().includes(parsedLocation.toLowerCase()));
      if (exact.length > 0) scored = exact;
    }

    scored.sort((a, b) => b.matchScore - a.matchScore);
    const top = scored.slice(0, 10);

    let content = `## 📊 Match Results\n\n**${scored.length}** matching profiles out of ${allMaids.length}`;
    if (allServices.length) content += ` | Services: ${allServices.map((s) => SERVICE_LABELS[s]).join(", ")}`;
    if (parsedLocation) content += ` | Location: ${parsedLocation}`;
    if (salary) content += ` | Budget: ₹${salary.toLocaleString()}`;
    content += "\n\n";

    const avgScore = scored.length > 0 ? Math.round(scored.reduce((s, m) => s + m.matchScore, 0) / scored.length) : 0;
    content += `**Fulfillment:** ${avgScore >= 75 ? "🟢" : avgScore >= 40 ? "🟡" : "🔴"} **${avgScore}%**`;
    if (scored.length === 0) content += `\n\n⚠️ No matches found. Try expanding criteria.`;

    logActivity("match_searched", `Searched matching maids: ${text.slice(0, 100)}`);
    setMessages((prev) => [...prev, { role: "assistant", content, matchResults: top.length > 0 ? top : null }]);
  };

  const handleFindClient = async (text: string, parsed: any) => {
    const { data: clients } = await supabase.from("clients").select("*");
    const allClients = clients || [];
    const lower = text.toLowerCase();

    const services = Object.entries(SERVICE_LABELS).filter(([, label]) =>
      lower.includes(label.toLowerCase().split(" ")[0].toLowerCase())
    ).map(([k]) => k as ServiceType);

    let filtered = allClients;
    if (services.length > 0) {
      filtered = filtered.filter((c) => services.some((s) => (c.services_needed || []).includes(s)));
    }

    const { MUMBAI_AREAS } = await import("@/data/serviceSkills");
    const area = MUMBAI_AREAS.find((a: string) => lower.includes(a.toLowerCase()));
    if (area) filtered = filtered.filter((c) => c.location?.toLowerCase().includes(area.toLowerCase()));

    let content = `## 📊 Matching Clients\n\n**${filtered.length}** clients found out of ${allClients.length}`;
    if (services.length) content += ` | Services: ${services.map((s) => SERVICE_LABELS[s]).join(", ")}`;
    if (area) content += ` | Location: ${area}`;
    content += "\n\n";

    if (filtered.length === 0) {
      content += "⚠️ No matching clients found.";
    } else {
      content += "| # | Client | Location | Budget | Services | Status |\n|---|---|---|---|---|---|\n";
      filtered.slice(0, 10).forEach((c, i) => {
        const svcs = (c.services_needed || []).map((s: string) => SERVICE_LABELS[s as ServiceType] || s).join(", ");
        content += `| ${i + 1} | ${c.client_name} | ${c.location} | ₹${c.budget_min?.toLocaleString()}-${c.budget_max?.toLocaleString()} | ${svcs} | ${c.status} |\n`;
      });
    }

    logActivity("match_searched", `Searched matching clients: ${text.slice(0, 100)}`);
    setMessages((prev) => [...prev, { role: "assistant", content }]);
  };

  const clearChat = () => {
    const fresh = [{ role: "assistant" as const, content: WELCOME_MSG }];
    setMessages(fresh);
    sessionStorage.removeItem("kaamvali_chat");
  };

  return (
    <AppLayout>
      <div className="mx-auto flex h-[calc(100vh-7rem)] md:h-[calc(100vh-8rem)] max-w-4xl flex-col -m-4 md:m-0 md:pb-0">
        {/* Header - compact on mobile */}
        <div className="flex items-center justify-between px-4 py-2 md:px-0 md:mb-3 border-b border-border md:border-0 bg-card md:bg-transparent">
          <h2 className="text-lg md:text-xl font-bold text-foreground flex items-center gap-2">
            <span className="text-xl">🧞</span> Genie
          </h2>
          <Button variant="ghost" size="sm" onClick={clearChat} className="text-xs text-muted-foreground h-7">Clear</Button>
        </div>

        {/* Chat area */}
        <div className="flex flex-1 flex-col overflow-hidden md:rounded-xl md:border md:border-border md:bg-card">
          <div ref={scrollRef} className="flex-1 space-y-3 md:space-y-4 overflow-y-auto px-3 py-3 md:p-4">
            {messages.map((msg, i) => (
              <div key={i}>
                <div className={`flex gap-2 md:gap-3 ${msg.role === "user" ? "justify-end" : ""}`}>
                  {msg.role === "assistant" && (
                    <div className="flex h-7 w-7 md:h-8 md:w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary/20 to-primary/5 text-base md:text-lg">
                      🧞
                    </div>
                  )}
                  <div className={`max-w-[85%] md:max-w-[90%] rounded-2xl px-3 py-2 md:px-4 md:py-3 text-sm ${
                    msg.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"
                  }`}>
                    {msg.role === "user" && msg.actionUsed && (
                      <p className="text-[10px] opacity-70 mb-1">{msg.actionUsed}</p>
                    )}
                    {msg.role === "assistant" ? (
                      <div className="prose prose-sm max-w-none dark:prose-invert [&_table]:text-xs [&_th]:px-2 [&_td]:px-2 [&_th]:py-1 [&_td]:py-1">
                        <ReactMarkdown>{msg.content}</ReactMarkdown>
                      </div>
                    ) : (
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    )}
                  </div>
                  {msg.role === "user" && (
                    <div className="flex h-7 w-7 md:h-8 md:w-8 shrink-0 items-center justify-center rounded-full bg-secondary/10">
                      <User className="h-3.5 w-3.5 md:h-4 md:w-4 text-secondary" />
                    </div>
                  )}
                </div>

                {/* Expandable match results table */}
                {msg.matchResults && msg.matchResults.length > 0 && (
                  <div className="ml-9 md:ml-11 mt-2 md:mt-3 overflow-x-auto rounded-lg border border-border">
                    <table className="w-full text-xs md:text-sm">
                      <thead>
                        <tr className="border-b border-border bg-muted/50">
                          <th className="px-2 md:px-3 py-1.5 text-left font-medium text-muted-foreground">#</th>
                          <th className="px-2 md:px-3 py-1.5 text-left font-medium text-muted-foreground">Name</th>
                          <th className="px-2 md:px-3 py-1.5 text-left font-medium text-muted-foreground hidden sm:table-cell">Location</th>
                          <th className="px-2 md:px-3 py-1.5 text-right font-medium text-muted-foreground">Salary</th>
                          <th className="px-2 md:px-3 py-1.5 text-left font-medium text-muted-foreground hidden md:table-cell">Skills</th>
                          <th className="px-2 md:px-3 py-1.5 text-center font-medium text-muted-foreground">Match</th>
                          <th className="px-2 md:px-3 py-1.5 text-left font-medium text-muted-foreground hidden lg:table-cell">Reason</th>
                          <th className="px-2 md:px-3 py-1.5 text-center font-medium text-muted-foreground">↗</th>
                        </tr>
                      </thead>
                      <tbody>
                        {msg.matchResults.map((m, idx) => (
                          <ExpandableMatchRow key={m.id} m={m} idx={idx} />
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Confirmation buttons */}
                {msg.pendingAction && (
                  <div className="ml-9 md:ml-11 mt-2 flex gap-2">
                    <Button size="sm" onClick={() => handleConfirm(i)} disabled={loading} className="gap-1.5 h-8 text-xs">
                      <Check className="h-3.5 w-3.5" /> Yes, Save
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => handleCancel(i)} disabled={loading} className="gap-1.5 h-8 text-xs">
                      <X className="h-3.5 w-3.5" /> Cancel
                    </Button>
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div className="flex gap-2 md:gap-3">
                <div className="flex h-7 w-7 md:h-8 md:w-8 shrink-0 items-center justify-center rounded-full bg-primary/10">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                </div>
                <div className="rounded-2xl bg-muted px-3 py-2 md:px-4 md:py-3 text-sm text-muted-foreground">Thinking...</div>
              </div>
            )}
          </div>

          {/* Action selector + input - improved mobile layout */}
          <div className="border-t border-border px-3 py-2 md:p-3 space-y-2 bg-card">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Select value={selectedAction} onValueChange={(v) => setSelectedAction(v as ChatAction)}>
                <SelectTrigger className="h-8 text-xs sm:w-[200px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.entries(ACTION_LABELS) as [ChatAction, string][]).map(([key, label]) => (
                    <SelectItem key={key} value={key} className="text-xs">{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <form onSubmit={(e) => { e.preventDefault(); handleSend(); }} className="flex flex-1 gap-2">
                <Input
                  placeholder="Type your message..."
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={loading}
                  className="flex-1 h-9"
                />
                <Button type="submit" size="icon" disabled={loading || !input.trim()} className="h-9 w-9 shrink-0">
                  <Send className="h-4 w-4" />
                </Button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

function extractSimpleName(text: string): string | undefined {
  const match = text.match(/(?:name\s*:?\s*)?([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)/);
  return match ? match[1] : undefined;
}

function extractSimplePhone(text: string): string | undefined {
  const match = text.match(/\b(\d{10})\b/);
  return match ? match[1] : undefined;
}

function buildLines(data: any, type: "maid" | "client"): string[] {
  const lines: string[] = [];
  if (type === "maid") {
    if (data.name) lines.push(`**Name:** ${data.name}`);
    if (data.phone) lines.push(`**Phone:** ${data.phone}`);
    if (data.age) lines.push(`**Age:** ${data.age}`);
    if (data.services?.length) lines.push(`**Services:** ${data.services.map((s: ServiceType) => SERVICE_LABELS[s] || s).join(", ")}`);
    if (data.work_area) lines.push(`**Area:** ${data.work_area}`);
    if (data.salary_expectation) lines.push(`**Salary:** ₹${data.salary_expectation.toLocaleString()}`);
  } else {
    if (data.client_name) lines.push(`**Client:** ${data.client_name}`);
    if (data.phone) lines.push(`**Phone:** ${data.phone}`);
    if (data.location) lines.push(`**Location:** ${data.location}`);
    if (data.services_needed?.length) lines.push(`**Services:** ${data.services_needed.map((s: ServiceType) => SERVICE_LABELS[s] || s).join(", ")}`);
    if (data.budget_min || data.budget_max) lines.push(`**Budget:** ₹${(data.budget_min || 0).toLocaleString()} - ₹${(data.budget_max || 0).toLocaleString()}`);
    if (data.timing) lines.push(`**Timing:** ${data.timing}`);
    if (data.bhk) lines.push(`**BHK:** ${data.bhk}`);
  }
  return lines;
}
