import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LANGUAGES, LANGUAGE_PROFICIENCY } from "@/data/serviceSkills";
import { Upload, Plus, X, Camera } from "lucide-react";
import { useRef, useState } from "react";

const PETS = ["Dog", "Cat", "Bird", "Fish", "Rabbit", "Hamster", "Other"];

interface Props {
  data: Record<string, any>;
  onChange: (key: string, value: any) => void;
}

export default function Step5Documents({ data, onChange }: Props) {
  const [customLang, setCustomLang] = useState("");
  const photoRef = useRef<HTMLInputElement>(null);
  const extraRef = useRef<HTMLInputElement>(null);

  const selectedLangs: { lang: string; level: string }[] = data.languages_detailed || [];
  const addLang = (l: string) => {
    if (selectedLangs.some((x) => x.lang === l)) return;
    onChange("languages_detailed", [...selectedLangs, { lang: l, level: "Basic" }]);
    onChange("languages", [...(data.languages || []), l]);
  };
  const removeLang = (l: string) => {
    onChange("languages_detailed", selectedLangs.filter((x) => x.lang !== l));
    onChange("languages", (data.languages || []).filter((x: string) => x !== l));
  };
  const setLevel = (l: string, lv: string) => {
    onChange("languages_detailed", selectedLangs.map((x) => x.lang === l ? { ...x, level: lv } : x));
  };

  const extraDocs: { file: File; preview: string; name: string }[] = data.extra_documents || [];
  const addExtra = (f: File) => onChange("extra_documents", [...extraDocs, { file: f, preview: URL.createObjectURL(f), name: f.name }]);
  const removeExtra = (i: number) => onChange("extra_documents", extraDocs.filter((_, idx) => idx !== i));

  const handlePhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) { onChange("photo_file", f); onChange("photo_preview", URL.createObjectURL(f)); }
  };

  const togglePet = (p: string) => {
    const cur: string[] = data.pet_types_handled || [];
    onChange("pet_types_handled", cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p]);
  };

  return (
    <div className="space-y-3">
      {/* Languages */}
      <div className="rounded-lg border border-border bg-card p-3 space-y-2">
        <Label className="text-xs font-semibold">Languages</Label>
        {selectedLangs.length > 0 && (
          <div className="space-y-1">
            {selectedLangs.map(({ lang, level }) => (
              <div key={lang} className="flex items-center gap-2 rounded-md border border-border bg-muted/30 px-2 py-1">
                <span className="flex-1 text-xs">{lang}</span>
                <Select value={level} onValueChange={(v) => setLevel(lang, v)}>
                  <SelectTrigger className="h-6 w-24 text-[10px]"><SelectValue /></SelectTrigger>
                  <SelectContent>{LANGUAGE_PROFICIENCY.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
                </Select>
                <button type="button" onClick={() => removeLang(lang)}><X className="h-3 w-3 text-muted-foreground hover:text-destructive" /></button>
              </div>
            ))}
          </div>
        )}
        <div className="flex flex-wrap gap-1">
          {LANGUAGES.filter((l) => !selectedLangs.some((s) => s.lang === l)).map((l) => (
            <Badge key={l} variant="outline" className="cursor-pointer text-[10px]" onClick={() => addLang(l)}>{l}</Badge>
          ))}
        </div>
        <div className="flex gap-1">
          <Input className="h-7 text-xs" placeholder="+ custom language" value={customLang} onChange={(e) => setCustomLang(e.target.value)} />
          {customLang.trim() && <button type="button" className="text-[11px] font-medium text-primary" onClick={() => { addLang(customLang.trim()); setCustomLang(""); }}>Add</button>}
        </div>
      </div>

      {/* Pet friendly */}
      <div className="rounded-lg border border-border bg-card p-3 space-y-2">
        <div className="flex items-center justify-between">
          <Label className="text-xs">🐾 Pet Friendly?</Label>
          <Switch checked={data.pet_friendly || false} onCheckedChange={(v) => onChange("pet_friendly", v)} />
        </div>
        {data.pet_friendly && (
          <div className="flex flex-wrap gap-1">
            {PETS.map((p) => (
              <Badge key={p} variant={(data.pet_types_handled || []).includes(p) ? "default" : "outline"} className="cursor-pointer text-[10px]" onClick={() => togglePet(p)}>{p}</Badge>
            ))}
          </div>
        )}
      </div>

      {/* Photo + Aadhaar uploads + extra docs */}
      <div className="rounded-lg border border-border bg-card p-3 space-y-3">
        <Label className="text-xs font-semibold">Photo & Documents</Label>
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => photoRef.current?.click()}
            className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-full border-2 border-dashed border-primary/40 bg-muted hover:border-primary">
            {data.photo_preview ? <img src={data.photo_preview} className="h-full w-full rounded-full object-cover" /> : <><Camera className="h-4 w-4 text-primary" /><span className="mt-0.5 text-[8px] text-muted-foreground">Photo</span></>}
          </button>
          <input ref={photoRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handlePhoto} />
          <p className="text-[11px] text-muted-foreground">Profile photo (optional)</p>
        </div>

        <div className="grid gap-2 sm:grid-cols-3">
          <DocBtn docKey="aadhaar_front" label="Aadhaar Front" data={data} onChange={onChange} />
          <DocBtn docKey="aadhaar_back" label="Aadhaar Back" data={data} onChange={onChange} />
          <DocBtn docKey="maid_photo" label="ID Photo" data={data} onChange={onChange} />
        </div>

        <div className="space-y-1.5">
          <Label className="text-[11px] text-muted-foreground">Extra Documents</Label>
          <div className="flex flex-wrap gap-1.5">
            {extraDocs.map((d, i) => (
              <div key={i} className="relative h-16 w-16 overflow-hidden rounded-md border border-border">
                <img src={d.preview} alt={d.name} className="h-full w-full object-cover" />
                <button type="button" onClick={() => removeExtra(i)} className="absolute -right-1 -top-1 rounded-full bg-destructive p-0.5 text-destructive-foreground"><X className="h-2.5 w-2.5" /></button>
              </div>
            ))}
            <button type="button" onClick={() => extraRef.current?.click()} className="flex h-16 w-16 flex-col items-center justify-center rounded-md border-2 border-dashed border-border bg-muted/50 hover:border-primary">
              <Plus className="h-3 w-3 text-muted-foreground" /><span className="text-[8px] text-muted-foreground">Add</span>
            </button>
            <input ref={extraRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) addExtra(f); }} />
          </div>
        </div>
      </div>

      {/* Couple → Worker B documents */}
      {(data.worker_type === "couple") && (
        <div className="rounded-lg border-2 border-primary/40 bg-card p-3 space-y-3">
          <Label className="text-xs font-bold uppercase tracking-wide text-primary">
            👨 Worker B — {data.partner_name?.trim() || "Partner"} Documents
          </Label>
          <div className="grid gap-2 sm:grid-cols-3">
            <DocBtn docKey="partner_aadhaar_front" label="Aadhaar Front" data={data} onChange={onChange} />
            <DocBtn docKey="partner_aadhaar_back" label="Aadhaar Back" data={data} onChange={onChange} />
            <DocBtn docKey="partner_photo" label="ID Photo" data={data} onChange={onChange} />
          </div>
        </div>
      )}

      {/* Experience */}
      <div className="rounded-lg border border-border bg-card p-3 space-y-2">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label className="text-xs">Experience (years)</Label>
            <Input type="number" placeholder="e.g. 5" value={data.experience_years || ""} onChange={(e) => onChange("experience_years", e.target.value)} />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Experience Notes</Label>
          <Textarea rows={2} placeholder="Where worked, what done, references…" value={data.experience_notes || ""} onChange={(e) => onChange("experience_notes", e.target.value)} />
        </div>
      </div>
    </div>
  );
}

function DocBtn({ docKey, label, data, onChange }: { docKey: string; label: string; data: Record<string, any>; onChange: (k: string, v: any) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const preview = data[`${docKey}_preview`];
  return (
    <div>
      <button type="button" onClick={() => ref.current?.click()}
        className="flex h-20 w-full flex-col items-center justify-center rounded-md border-2 border-dashed border-border bg-muted/50 hover:border-primary">
        {preview ? <img src={preview} alt={label} className="h-full w-full rounded-md object-cover" /> : <><Upload className="h-4 w-4 text-muted-foreground" /><span className="mt-1 text-[10px] text-muted-foreground">{label}</span></>}
      </button>
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) { onChange(`${docKey}_file`, f); onChange(`${docKey}_preview`, URL.createObjectURL(f)); } }} />
    </div>
  );
}
