import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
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
      const now = new Date();
      const future = new Date(now.getTime() + 30 * 86400000);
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
];

export default function GenieCommandBar() {
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const q = query.toLowerCase().trim();
  const suggestions = q.length >= 2
    ? COMMAND_RULES.filter((r) => r.keywords.some((kw) => kw.includes(q) || q.includes(kw)))
    : [];

  const handleSelect = (rule: CommandRule) => {
    rule.action(navigate);
    setQuery("");
    setFocused(false);
    inputRef.current?.blur();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && suggestions.length > 0) {
      e.preventDefault();
      handleSelect(suggestions[0]);
    }
    if (e.key === "Escape") {
      setQuery("");
      setFocused(false);
      inputRef.current?.blur();
    }
  };

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Keyboard shortcut: Ctrl+K or Cmd+K
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);

  return (
    <div ref={wrapperRef} className="relative w-full max-w-md">
      <div className="relative">
        <Sparkles className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-primary" />
        <Input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          onKeyDown={handleKeyDown}
          placeholder="Ask Genie... (Ctrl+K)"
          className="h-9 pl-9 pr-8 text-sm bg-muted/50 border-border/50 focus:bg-background"
        />
        {query && (
          <button
            onClick={() => { setQuery(""); inputRef.current?.focus(); }}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Suggestions dropdown */}
      {focused && (q.length >= 2 || q.length === 0) && (
        <div className="absolute top-full left-0 right-0 z-50 mt-1 rounded-lg border border-border bg-popover shadow-lg overflow-hidden">
          {suggestions.length > 0 ? (
            suggestions.map((rule, i) => (
              <button
                key={i}
                onClick={() => handleSelect(rule)}
                className={cn(
                  "flex w-full items-center justify-between px-3 py-2.5 text-sm hover:bg-accent transition-colors text-left",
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
            <div className="px-3 py-2 text-xs text-muted-foreground">
              <div className="font-medium mb-1">Try commands like:</div>
              <div className="space-y-0.5">
                <div>• "pending payment"</div>
                <div>• "best maid"</div>
                <div>• "high budget"</div>
                <div>• "expiring contracts"</div>
              </div>
            </div>
          ) : (
            <div className="px-3 py-3 text-sm text-muted-foreground text-center">
              No matching commands
            </div>
          )}
        </div>
      )}
    </div>
  );
}
