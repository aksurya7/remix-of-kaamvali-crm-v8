import { useState, useRef, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Send, Loader2, Check, X, Trash2, ExternalLink, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SERVICE_LABELS, ServiceType } from "@/types/maid";
import ReactMarkdown from "react-markdown";
import { useToast } from "@/hooks/use-toast";
import { logActivity } from "@/lib/activityLogger";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  proposedAction?: ProposedAction | null;
  isError?: boolean;
}

interface ProposedAction {
  action_type: string;
  data: Record<string, any>;
  summary: string;
  entity_id?: string;
  executed?: boolean;
  cancelled?: boolean;
}

interface ConversationContext {
  entity_id?: string;
  entity_type?: string;
}

const WELCOME_MSG = `🧞 **Hey! I'm Genie — your smart CRM assistant.**

Just tell me what you need in plain English or Hinglish:

| 🔍 Search | 📊 History | ⚡ Actions |
|---|---|---|
| "cook in Andheri, 15k" | "Sharma ji ka history" | "new client add karo" |
| "babysitter dhundo" | "contract details dikhao" | "task create karo" |
| "unpaid contracts" | "maid ki details" | "reminder set karo" |
| "expiring contracts" | "replacement history" | "match engine chalao" |

I understand context — say **"iska history"** after searching and I'll know who you mean! 🎯`;

function loadPersistedMessages(): ChatMessage[] {
  try {
    const saved = sessionStorage.getItem("genie_chat_v2");
    if (saved) return JSON.parse(saved);
  } catch {}
  return [{ role: "assistant", content: WELCOME_MSG }];
}

function loadContext(): ConversationContext {
  try {
    const saved = sessionStorage.getItem("genie_context");
    if (saved) return JSON.parse(saved);
  } catch {}
  return {};
}

function persistMessages(msgs: ChatMessage[]) {
  try {
    sessionStorage.setItem("genie_chat_v2", JSON.stringify(msgs.slice(-50)));
  } catch {}
}

function persistContext(ctx: ConversationContext) {
  try {
    sessionStorage.setItem("genie_context", JSON.stringify(ctx));
  } catch {}
}

export default function ChatAssistant() {
  const [messages, setMessages] = useState<ChatMessage[]>(loadPersistedMessages);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [context, setContext] = useState<ConversationContext>(loadContext);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    persistMessages(messages);
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    persistContext(context);
  }, [context]);

  const executeAction = useCallback(async (action: ProposedAction): Promise<{ success: boolean; message: string }> => {
    try {
      const { action_type, data, entity_id } = action;

      if (action_type === "add_client") {
        const { error } = await supabase.from("clients").insert({
          client_name: data.client_name || "Unknown",
          phone: data.phone || "0000000000",
          location: data.location || "Not specified",
          services_needed: data.services_needed || [],
          budget_min: data.budget_min || 0,
          budget_max: data.budget_max || 0,
          hours_needed: data.hours_needed || "8",
          timing: data.timing,
          bhk: data.bhk,
        });
        if (error) return { success: false, message: error.message };
        logActivity("client_added", `Added client "${data.client_name}" via Genie`, "client");
        return { success: true, message: `Client "${data.client_name}" added successfully!` };
      }

      if (action_type === "add_maid") {
        const { error } = await supabase.from("maids").insert({
          name: data.name,
          phone: data.phone || "0000000000",
          age: data.age,
          services: data.services || [],
          work_area: data.work_area || "Not specified",
          current_address: data.current_address || data.work_area || "Not specified",
          salary_expectation: data.salary_expectation,
          experience_years: data.experience_years,
        });
        if (error) return { success: false, message: error.message };
        logActivity("maid_added", `Added maid "${data.name}" via Genie`, "maid");
        return { success: true, message: `Maid "${data.name}" added successfully!` };
      }

      if (action_type === "add_requirement" && data.client_id) {
        const { error } = await supabase.from("client_requirements").insert({
          client_id: data.client_id,
          service_type: data.service_type || "house_maid",
          location: data.location || "",
          budget_min: data.budget_min || 0,
          budget_max: data.budget_max || 0,
          work_type: data.work_type || "full_time",
          hours_needed: data.hours_needed || "8",
          notes: data.notes,
        });
        if (error) return { success: false, message: error.message };
        logActivity("requirement_added", `Added requirement via Genie`, "client", data.client_id);
        return { success: true, message: "Requirement added successfully!" };
      }

      if (action_type === "add_task") {
        const { error } = await supabase.from("manual_tasks").insert({
          client_id: data.client_id,
          task_type: data.task_type || "follow_up",
          title: data.title || "Follow-up",
          notes: data.notes,
          priority: data.priority || "normal",
          due_date: data.due_date,
        });
        if (error) return { success: false, message: error.message };
        return { success: true, message: "Task created successfully!" };
      }

      if (action_type === "update_client" && entity_id) {
        const { error } = await supabase.from("clients").update(data as any).eq("id", entity_id);
        if (error) return { success: false, message: error.message };
        logActivity("client_edited", `Updated client via Genie`, "client", entity_id);
        return { success: true, message: "Client updated successfully!" };
      }

      if (action_type === "update_maid" && entity_id) {
        const { error } = await supabase.from("maids").update(data as any).eq("id", entity_id);
        if (error) return { success: false, message: error.message };
        logActivity("maid_edited", `Updated maid via Genie`, "maid", entity_id);
        return { success: true, message: "Maid updated successfully!" };
      }

      return { success: false, message: "Unknown action type" };
    } catch (e) {
      return { success: false, message: e instanceof Error ? e.message : "Failed" };
    }
  }, []);

  const handleConfirm = useCallback(async (msgIndex: number) => {
    const msg = messages[msgIndex];
    if (!msg.proposedAction || msg.proposedAction.executed || msg.proposedAction.cancelled) return;

    setLoading(true);
    const result = await executeAction(msg.proposedAction);

    setMessages((prev) => {
      const updated = [...prev];
      updated[msgIndex] = {
        ...updated[msgIndex],
        proposedAction: { ...updated[msgIndex].proposedAction!, executed: true },
      };
      updated.push({
        role: "assistant",
        content: result.success ? `✅ ${result.message}` : `⚠️ Error: ${result.message}`,
        isError: !result.success,
      });
      return updated;
    });

    if (result.success) {
      toast({ title: "Done!", description: result.message });
    }
    setLoading(false);
  }, [messages, executeAction, toast]);

  const handleCancel = useCallback((msgIndex: number) => {
    setMessages((prev) => {
      const updated = [...prev];
      updated[msgIndex] = {
        ...updated[msgIndex],
        proposedAction: { ...updated[msgIndex].proposedAction!, cancelled: true },
      };
      updated.push({ role: "assistant", content: "❌ Action cancelled. No changes made." });
      return updated;
    });
  }, []);

  const handleSend = async () => {
    const text = input.trim();
    if (!text || loading) return;

    const userMsg: ChatMessage = { role: "user", content: text };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      // Build conversation history for AI (last 20 messages)
      const historyForAI = messages
        .filter((m) => !m.isError)
        .slice(-20)
        .map((m) => ({
          role: m.role,
          content: m.content,
        }));
      historyForAI.push({ role: "user", content: text });

      const response = await supabase.functions.invoke("genie-chat", {
        body: { messages: historyForAI, context },
      });

      if (response.error) {
        throw new Error(response.error.message || "Failed to get response");
      }

      const data = response.data;

      if (data.error) {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: `⚠️ ${data.error}`, isError: true },
        ]);
        setLoading(false);
        return;
      }

      const assistantMsg: ChatMessage = {
        role: "assistant",
        content: data.content || "I couldn't process that. Please try again.",
      };

      if (data.proposed_action && data.proposed_action.__proposed_action) {
        assistantMsg.proposedAction = {
          action_type: data.proposed_action.action_type,
          data: data.proposed_action.data,
          summary: data.proposed_action.summary,
          entity_id: data.proposed_action.entity_id,
        };
      }

      // Update context from response content (try to extract entity references)
      extractAndUpdateContext(data.content, text);

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (e) {
      console.error("Genie error:", e);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "❌ Something went wrong. Please try again.",
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  const extractAndUpdateContext = (content: string, userText: string) => {
    // Try to detect entity IDs in the response for context tracking
    const uuidMatch = content?.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
    if (uuidMatch) {
      const lower = (content + " " + userText).toLowerCase();
      const type = lower.includes("client") ? "client" : lower.includes("maid") ? "maid" : undefined;
      if (type) {
        setContext({ entity_id: uuidMatch[0], entity_type: type });
      }
    }
  };

  const clearChat = () => {
    const fresh: ChatMessage[] = [{ role: "assistant", content: WELCOME_MSG }];
    setMessages(fresh);
    setContext({});
    sessionStorage.removeItem("genie_chat_v2");
    sessionStorage.removeItem("genie_context");
  };

  const quickPrompts = [
    "Dashboard stats dikhao",
    "Expiring contracts batao",
    "Unpaid contracts",
    "Open requirements list",
  ];

  return (
    <AppLayout>
      <div className="mx-auto flex h-[calc(100vh-7rem)] md:h-[calc(100vh-8rem)] max-w-4xl flex-col -m-4 md:m-0">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2 md:px-0 md:mb-3 border-b border-border md:border-0 bg-card md:bg-transparent">
          <h2 className="text-lg md:text-xl font-bold text-foreground flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            <span>Genie</span>
            <Badge variant="secondary" className="text-[10px] font-normal">AI</Badge>
          </h2>
          <div className="flex items-center gap-2">
            {context.entity_type && (
              <Badge variant="outline" className="text-[10px] hidden sm:inline-flex">
                Context: {context.entity_type}
              </Badge>
            )}
            <Button variant="ghost" size="sm" onClick={clearChat} className="text-xs text-muted-foreground h-7 gap-1">
              <Trash2 className="h-3 w-3" /> Clear
            </Button>
          </div>
        </div>

        {/* Chat area */}
        <div className="flex flex-1 flex-col overflow-hidden md:rounded-xl md:border md:border-border md:bg-card">
          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-3 py-3 md:p-4">
            {messages.map((msg, i) => (
              <div key={i}>
                <div className={`flex gap-2 ${msg.role === "user" ? "justify-end" : ""}`}>
                  {msg.role === "assistant" && (
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary/20 to-primary/5 text-base mt-0.5">
                      🧞
                    </div>
                  )}
                  <div
                    className={`max-w-[88%] rounded-2xl px-3 py-2 text-sm ${
                      msg.role === "user"
                        ? "bg-primary text-primary-foreground"
                        : msg.isError
                        ? "bg-destructive/10 text-destructive border border-destructive/20"
                        : "bg-muted text-foreground"
                    }`}
                  >
                    {msg.role === "assistant" ? (
                      <div className="prose prose-sm max-w-none dark:prose-invert [&_table]:text-xs [&_th]:px-2 [&_td]:px-2 [&_th]:py-1 [&_td]:py-1 [&_table]:w-full [&_table]:border-collapse [&_th]:border [&_td]:border [&_th]:border-border [&_td]:border-border [&_th]:bg-muted/50">
                        <ReactMarkdown>{msg.content}</ReactMarkdown>
                      </div>
                    ) : (
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    )}
                  </div>
                </div>

                {/* Proposed action confirmation */}
                {msg.proposedAction && !msg.proposedAction.executed && !msg.proposedAction.cancelled && (
                  <div className="ml-9 mt-2">
                    <Card className="p-3 border-primary/30 bg-primary/5">
                      <div className="text-xs font-medium text-primary mb-1.5 flex items-center gap-1.5">
                        <Sparkles className="h-3 w-3" />
                        Proposed Action: {msg.proposedAction.action_type.replace(/_/g, " ").toUpperCase()}
                      </div>
                      <p className="text-sm text-foreground mb-3">{msg.proposedAction.summary}</p>
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => handleConfirm(i)} disabled={loading} className="gap-1.5 h-7 text-xs">
                          <Check className="h-3 w-3" /> Confirm
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => handleCancel(i)} disabled={loading} className="gap-1.5 h-7 text-xs">
                          <X className="h-3 w-3" /> Cancel
                        </Button>
                      </div>
                    </Card>
                  </div>
                )}

                {msg.proposedAction?.executed && (
                  <div className="ml-9 mt-1">
                    <Badge variant="default" className="text-[10px] bg-green-600">✓ Executed</Badge>
                  </div>
                )}

                {msg.proposedAction?.cancelled && (
                  <div className="ml-9 mt-1">
                    <Badge variant="outline" className="text-[10px]">✗ Cancelled</Badge>
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex gap-2">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                </div>
                <div className="rounded-2xl bg-muted px-3 py-2 text-sm text-muted-foreground flex items-center gap-2">
                  <span>Thinking</span>
                  <span className="animate-pulse">...</span>
                </div>
              </div>
            )}
          </div>

          {/* Quick prompts (only show when few messages) */}
          {messages.length <= 2 && !loading && (
            <div className="px-3 pb-2 flex flex-wrap gap-1.5">
              {quickPrompts.map((p) => (
                <button
                  key={p}
                  onClick={() => { setInput(p); }}
                  className="text-[11px] px-2.5 py-1 rounded-full border border-border bg-muted/50 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                >
                  {p}
                </button>
              ))}
            </div>
          )}

          {/* Input */}
          <div className="border-t border-border px-3 py-2 md:p-3 bg-card">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="flex gap-2"
            >
              <Input
                ref={inputRef}
                placeholder="Ask Genie anything... (English / Hinglish)"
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
    </AppLayout>
  );
}
