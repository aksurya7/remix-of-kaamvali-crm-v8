import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Plus, Sparkles, Loader2, X, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useSkills } from "@/hooks/useSkills";
import { normalizeValue } from "@/data/fieldDefaults";
import {
  isTopWorkService,
  intersectTopWork,
  topWorkState,
  applyTopWorkToggle,
  TopWorkScope,
} from "@/data/topWork";

interface Props {
  service: string;
  selected: string[];
  onChange: (next: string[]) => void;
  /** Maid module restricts Top Work to house_maid only. Client allows all 3. */
  scope?: TopWorkScope;
  size?: "sm" | "md";
  createdBy?: string;
  /** Optional: empty-state hint text */
  emptyHint?: string;
}

/**
 * Unified Skills selector used by maid registration, edit-maid, and client requirements.
 * - Renders skill chips from `custom_skills`
 * - Optional Top Work quick-pick chip (scope-aware)
 * - Inline "+ Add more" chip that inserts into `custom_skills` + logs `field_suggestions`,
 *   then auto-selects the new skill.
 */
export default function SkillSelector({
  service,
  selected,
  onChange,
  scope = "client",
  size = "sm",
  createdBy = "Caller",
  emptyHint,
}: Props) {
  const { getSkillsForService, refetch } = useSkills();
  const dbSkills = service ? getSkillsForService(service as any) : [];
  const customs = selected.filter((s) => !dbSkills.includes(s));
  const allSkills = [...dbSkills, ...customs];

  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (adding) inputRef.current?.focus();
  }, [adding]);

  const toggle = (sk: string) => {
    onChange(selected.includes(sk) ? selected.filter((x) => x !== sk) : [...selected, sk]);
  };

  const cancel = () => {
    setAdding(false);
    setText("");
  };

  const submit = async () => {
    const raw = text.trim();
    if (!raw || !service) return;
    const final = normalizeValue(raw.replace(/\s+/g, " "));
    const finalLower = final.toLowerCase();

    // Already in current list (DB or custom selected) → just select & exit
    const existing = allSkills.find((s) => s.toLowerCase() === finalLower);
    if (existing) {
      if (!selected.includes(existing)) onChange([...selected, existing]);
      cancel();
      toast({ title: "Already exists", description: `Selected "${existing}"` });
      return;
    }

    setBusy(true);
    try {
      // Case-insensitive check against DB
      const { data: existRow } = await supabase
        .from("custom_skills")
        .select("name")
        .eq("service_type", service)
        .ilike("name", final)
        .maybeSingle();

      let nameToUse = final;
      if (existRow) {
        nameToUse = (existRow as any).name || final;
      } else {
        const { error } = await supabase.from("custom_skills").insert({
          name: final,
          service_type: service,
          is_active: true,
          sort_order: 999,
        } as any);
        if (error) {
          toast({ title: "Add failed", description: error.message, variant: "destructive" });
          setBusy(false);
          return;
        }
      }

      // Log spell-check suggestion (dedupe)
      const { data: sugg } = await supabase
        .from("field_suggestions")
        .select("id")
        .eq("field_name", `skill_${service}`)
        .ilike("value", nameToUse)
        .limit(1);
      if (!sugg || sugg.length === 0) {
        await supabase.from("field_suggestions").insert({
          field_name: `skill_${service}`,
          value: nameToUse,
          status: "pending",
          created_by: createdBy,
        } as any);
      }

      onChange([...selected, nameToUse]);
      toast({ title: "Skill added", description: `"${nameToUse}" added & selected` });
      cancel();
      // Refetch in background so the new skill appears for everyone
      Promise.resolve().then(() => refetch());
    } finally {
      setBusy(false);
    }
  };

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      submit();
    } else if (e.key === "Escape") {
      e.preventDefault();
      cancel();
    }
  };

  const chipText = size === "sm" ? "text-[10px] px-2 py-1" : "text-[11px] px-2.5 py-1";

  // Top Work chip
  const showTopWork =
    isTopWorkService(service, scope) && intersectTopWork(dbSkills, service).length > 0;
  const twState = showTopWork ? topWorkState(dbSkills, selected, service) : "none";
  const twLabel = twState === "all" ? "✓ Top Work" : twState === "partial" ? "Top Work (partial)" : "Top Work";

  return (
    <div className="space-y-1.5">
      {showTopWork && (
        <Badge
          variant={twState === "all" ? "default" : "outline"}
          className={`cursor-pointer ${chipText} gap-1 inline-flex items-center mr-1`}
          onClick={() => onChange(applyTopWorkToggle(dbSkills, selected, service))}
          title="Quick-select common tasks"
        >
          <Sparkles className="h-3 w-3" />
          {twLabel}
        </Badge>
      )}

      <div className="flex flex-wrap gap-1.5 items-center">
        {allSkills.length === 0 && !adding && (
          <span className="text-[10px] italic text-muted-foreground">
            {emptyHint || "No skills yet. Use “+ Add more” →"}
          </span>
        )}
        {allSkills.map((sk) => (
          <Badge
            key={sk}
            variant={selected.includes(sk) ? "default" : "outline"}
            className={`cursor-pointer ${chipText} transition-colors`}
            onClick={() => toggle(sk)}
          >
            {sk}
          </Badge>
        ))}

        {!adding ? (
          <Badge
            variant="outline"
            className={`cursor-pointer ${chipText} border-dashed text-primary inline-flex items-center gap-1`}
            onClick={() => setAdding(true)}
          >
            <Plus className="h-3 w-3" /> Add more
          </Badge>
        ) : (
          <span className="inline-flex items-center gap-1">
            <Input
              ref={inputRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onKey}
              placeholder="New skill…"
              disabled={busy}
              className="h-7 text-xs w-40"
            />
            <button
              type="button"
              onClick={submit}
              disabled={busy || !text.trim()}
              className="text-primary p-1 disabled:opacity-50"
              title="Add (Enter)"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={cancel}
              disabled={busy}
              className="text-muted-foreground p-1"
              title="Cancel (Esc)"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </span>
        )}
      </div>
    </div>
  );
}
