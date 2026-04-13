import { useState, useRef, useEffect, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useTheme } from "@/components/ThemeProvider";
import { Input } from "@/components/ui/input";
import { Sparkles, ArrowRight, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface CommandRule {
  keywords: string[];
  label: string;
  description: string;
  action: (navigate: (path: string) => void) => void;
}

const COMMAND_RULES: CommandRule[] = [
  {
    keywords: ["best maid", "match", "auto match", "find maid"],
    label: "Find Best Maid",
    description: "Open Match Engine",
    action: (nav) => nav("/match-engine"),
  },
  {
    keywords: ["pending payment", "unpaid", "due payment", "remaining payment"],
    label: "Pending Payments",
    description: "Show unpaid contracts",
    action: (nav) => nav("/explorer?tab=contracts&contractStatus=unpaid"),
  },
  {
    keywords: ["high budget", "big budget", "premium client", "expensive"],
    label: "High Budget Clients",
    description: "Clients with budget > ₹15,000",
    action: (nav) => nav("/explorer?tab=clients&advBudgetMin=15000"),
  },
  {
    keywords: ["expiring", "expire soon", "renewal", "ending soon"],
    label: "Expiring Contracts",
    description: "Contracts ending within 30 days",
    action: (nav) => {
      const future = new Date(Date.now() + 30 * 86400000);
      nav(`/explorer?tab=contracts&contractStatus=active&to=${future.toISOString().split("T")[0]}`);
    },
  },
  {
    keywords: ["no activity", "inactive client", "without activity", "dormant"],
    label: "Inactive Clients",
    description: "Clients with no recent activity",
    action: (nav) => nav("/explorer?tab=clients&pipeline=Fresh"),
  },
  {
    keywords: ["all maid", "list maid", "show maid", "maid list"],
    label: "All Maids",
    description: "View full maid list",
    action: (nav) => nav("/maids"),
  },
  {
    keywords: ["all client", "list client", "show client", "client list"],
    label: "All Clients",
    description: "View full client list",
    action: (nav) => nav("/clients"),
  },
  {
    keywords: ["active contract", "running contract"],
    label: "Active Contracts",
    description: "Show active contracts",
    action: (nav) => nav("/explorer?tab=contracts&contractStatus=active"),
  },
  {
    keywords: ["lost", "lost client", "lost lead"],
    label: "Lost Leads",
    description: "Show lost pipeline clients",
    action: (nav) => nav("/explorer?tab=requirements&pipeline=Lost"),
  },
  {
    keywords: ["hired", "hired maid", "completed hire"],
    label: "Hired",
    description: "Show hired pipeline entries",
    action: (nav) => nav("/explorer?tab=requirements&pipeline=Hired"),
  },
  {
    keywords: ["dashboard", "overview", "home"],
    label: "Dashboard",
    description: "Go to dashboard",
    action: (nav) => nav("/"),
  },
  {
    keywords: ["setting", "admin", "config"],
    label: "Settings",
    description: "Open admin settings",
    action: (nav) => nav("/admin/settings"),
  },
  {
    keywords: ["task", "follow up", "followup", "reminder", "pending task"],
    label: "Tasks",
    description: "View follow-ups, payments & renewals",
    action: (nav) => nav("/tasks"),
  },
  {
    keywords: ["payment pending", "payment due", "unpaid contract"],
    label: "Payment Tasks",
    description: "Show pending payment tasks",
    action: (nav) => nav("/tasks?tab=payment"),
  },
  {
    keywords: ["renewal due", "expiring contract", "renewal task"],
    label: "Renewal Tasks",
    description: "Show renewal reminders",
    action: (nav) => nav("/tasks?tab=renewal"),
  },
  {
    keywords: ["replacement", "replace maid", "maid replace", "swap maid"],
    label: "Replacements",
    description: "View replacement requests",
    action: (nav) => nav("/replacements"),
  },
];

export default function FloatingChatButton() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { primaryColor } = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const q = query.toLowerCase().trim();
  const suggestions = q.length >= 2
    ? COMMAND_RULES.filter((r) => r.keywords.some((kw) => kw.includes(q) || q.includes(kw)))
    : [];

  const handleOpen = useCallback(() => {
    setOpen(true);
    setQuery("");
    setTimeout(() => inputRef.current?.focus(), 50);
  }, []);

  const handleClose = useCallback(() => {
    setOpen(false);
    setQuery("");
  }, []);

  const handleSelect = useCallback((rule: CommandRule) => {
    rule.action(navigate);
    setOpen(false);
    setQuery("");
  }, [navigate]);

  // Ctrl+K global shortcut
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setOpen(prev => !prev);
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);

  // Focus input when opened
  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50);
  }, [open]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        handleClose();
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open, handleClose]);

  // Hide on public/login pages
  if (pathname.startsWith("/share/") || pathname === "/login" || pathname === "/pending") return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && suggestions.length > 0) {
      e.preventDefault();
      handleSelect(suggestions[0]);
    }
    if (e.key === "Escape") {
      handleClose();
    }
  };

  return (
    <>
      {/* Floating Genie Button */}
      <button
        onClick={handleOpen}
        className="fixed bottom-20 right-3 z-50 flex h-14 w-14 items-center justify-center rounded-full shadow-lg transition-transform hover:scale-110 active:scale-95 md:bottom-6 md:right-6 border-2 border-background/30"
        style={{ background: `linear-gradient(135deg, ${primaryColor}, ${primaryColor}dd)` }}
        title="Genie (Ctrl+K)"
      >
        <span className="text-2xl">🧞</span>
      </button>

      {/* Command overlay */}
      {open && (
        <div className="fixed inset-0 z-[60] flex items-start justify-center pt-[20vh] bg-black/40 backdrop-blur-sm">
          <div ref={panelRef} className="w-full max-w-md mx-4 rounded-xl border border-border bg-card shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Search input */}
            <div className="relative border-b border-border">
              <Sparkles className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-primary" />
              <Input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask Genie... (type a command)"
                className="h-12 pl-10 pr-10 text-sm border-0 rounded-none focus-visible:ring-0 bg-transparent"
              />
              <button
                onClick={handleClose}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Results */}
            <div className="max-h-72 overflow-y-auto">
              {suggestions.length > 0 ? (
                suggestions.map((rule, i) => (
                  <button
                    key={i}
                    onClick={() => handleSelect(rule)}
                    className={cn(
                      "flex w-full items-center justify-between px-4 py-3 text-sm hover:bg-accent transition-colors text-left",
                      i === 0 && "bg-accent/50"
                    )}
                  >
                    <div>
                      <div className="font-medium text-foreground">{rule.label}</div>
                      <div className="text-xs text-muted-foreground">{rule.description}</div>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  </button>
                ))
              ) : q.length === 0 ? (
                <div className="px-4 py-3 text-xs text-muted-foreground">
                  <div className="font-medium mb-1.5">Try commands like:</div>
                  <div className="space-y-1">
                    <div>• "pending payment"</div>
                    <div>• "best maid"</div>
                    <div>• "high budget"</div>
                    <div>• "expiring contracts"</div>
                    <div>• "lost leads"</div>
                  </div>
                </div>
              ) : q.length >= 2 ? (
                <div className="px-4 py-4 text-sm text-muted-foreground text-center">
                  No matching commands
                </div>
              ) : null}
            </div>

            {/* Footer */}
            <div className="border-t border-border px-4 py-2 flex items-center justify-between text-[10px] text-muted-foreground">
              <span>Genie Command Bar</span>
              <kbd className="px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-mono">Ctrl+K</kbd>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
