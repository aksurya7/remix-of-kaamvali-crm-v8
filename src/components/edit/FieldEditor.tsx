// PHASE EDIT.1 — Field-level input renderer (pilot)
// Drives input UI from EditorFieldConfig. Pulls vocab options on demand.

import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { X } from "lucide-react";
import type { EditorFieldConfig } from "@/lib/edit/sectionFieldConfigs";

interface Props {
  config: EditorFieldConfig;
  value: any;
  onChange: (v: any) => void;
  error?: string;
  /** Visually mark this field as changed (dirty) */
  changed?: boolean;
}

export default function FieldEditor({ config, value, onChange, error, changed }: Props) {
  const [vocabOptions, setVocabOptions] = useState<{ value: string; label: string }[]>(config.options || []);

  useEffect(() => {
    if (!config.vocabSource) return;
    let cancelled = false;
    const valueField = config.vocabValueField || "name";
    const labelField = config.vocabLabelField || "name";
    (async () => {
      let q: any = (supabase.from as any)(config.vocabSource).select(`${valueField}, ${labelField}`);
      if ((config as any).vocabFilter) {
        for (const [k, v] of Object.entries((config as any).vocabFilter as Record<string, any>)) {
          q = q.eq(k, v);
        }
      }
      // Most vocab tables expose is_active + sort_order — guard so missing cols don't error.
      try { q = q.eq("is_active", true); } catch { /* noop */ }
      try { q = q.order("sort_order", { ascending: true }); } catch { /* noop */ }
      const { data, error } = await q;
      if (cancelled) return;
      if (error || !data) return;
      setVocabOptions(data.map((r: any) => ({ value: String(r[valueField]), label: String(r[labelField] ?? r[valueField]) })));
    })();
    return () => { cancelled = true; };
  }, [config.vocabSource, config.vocabValueField, config.vocabLabelField, JSON.stringify((config as any).vocabFilter || {})]);

  const wrapperClass = cn(
    "space-y-1",
    config.span === 2 ? "sm:col-span-2" : ""
  );

  const inputClass = cn(
    "transition-colors",
    changed && "border-primary ring-1 ring-primary/30",
    error && "border-destructive ring-1 ring-destructive/30"
  );

  return (
    <div className={wrapperClass}>
      <Label className="text-[11px] uppercase tracking-wide text-muted-foreground flex items-center gap-1.5">
        {config.label}
        {changed && <span className="text-[9px] font-normal text-primary normal-case">• edited</span>}
      </Label>

      {config.input === "text" && (
        <Input
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
          className={inputClass}
        />
      )}

      {config.input === "number" && (
        <Input
          type="number"
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
          className={inputClass}
        />
      )}

      {config.input === "date" && (
        <Input
          type="date"
          value={value ? String(value).slice(0, 10) : ""}
          onChange={(e) => onChange(e.target.value || null)}
          className={inputClass}
        />
      )}

      {config.input === "textarea" && (
        <Textarea
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
          className={inputClass}
          rows={3}
        />
      )}

      {config.input === "boolean" && (
        <div className="flex items-center gap-2 h-9">
          <Switch checked={!!value} onCheckedChange={onChange} />
          <span className="text-xs text-muted-foreground">{value ? "Yes" : "No"}</span>
        </div>
      )}

      {config.input === "select" && (
        <Select value={value ?? ""} onValueChange={(v) => onChange(v || null)}>
          <SelectTrigger className={inputClass}>
            <SelectValue placeholder="Select…" />
          </SelectTrigger>
          <SelectContent>
            {vocabOptions.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      {config.input === "chips" && (
        <ChipsInput value={value} onChange={onChange} className={inputClass} />
      )}

      {config.input === "multi_select" && (
        <MultiSelectChips
          value={Array.isArray(value) ? value : []}
          options={vocabOptions}
          onChange={onChange}
          className={inputClass}
        />
      )}

      {config.hint && !error && (
        <p className="text-[10px] text-muted-foreground">{config.hint}</p>
      )}
      {error && <p className="text-[10px] text-destructive">{error}</p>}
    </div>
  );
}

function ChipsInput({ value, onChange, className }: { value: any; onChange: (v: string[]) => void; className?: string }) {
  const list: string[] = Array.isArray(value) ? value : [];
  const [draft, setDraft] = useState("");
  const add = () => {
    const v = draft.trim();
    if (!v || list.includes(v)) { setDraft(""); return; }
    onChange([...list, v]);
    setDraft("");
  };
  const remove = (v: string) => onChange(list.filter((x) => x !== v));

  return (
    <div className={cn("rounded-md border bg-background px-2 py-1.5 flex flex-wrap items-center gap-1.5", className)}>
      {list.map((v) => (
        <Badge key={v} variant="secondary" className="gap-1 pl-2 pr-1 font-normal">
          {v}
          <button type="button" onClick={() => remove(v)} className="hover:text-destructive">
            <X className="h-3 w-3" />
          </button>
        </Badge>
      ))}
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); }
          else if (e.key === "Backspace" && !draft && list.length) remove(list[list.length - 1]);
        }}
        onBlur={add}
        placeholder={list.length ? "" : "Add…"}
        className="flex-1 min-w-[60px] bg-transparent text-sm outline-none"
      />
    </div>
  );
}

function MultiSelectChips({
  value, options, onChange, className,
}: {
  value: string[];
  options: { value: string; label: string }[];
  onChange: (v: string[]) => void;
  className?: string;
}) {
  const toggle = (v: string) =>
    onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  return (
    <div className={cn("rounded-md border bg-background px-2 py-1.5 flex flex-wrap gap-1.5 min-h-9", className)}>
      {options.length === 0 && (
        <span className="text-xs text-muted-foreground py-1">Loading options…</span>
      )}
      {options.map((o) => {
        const active = value.includes(o.value);
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => toggle(o.value)}
            className={cn(
              "text-xs px-2 py-1 rounded-md border transition-colors",
              active
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground border-border"
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
