import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import SmartSelect from "@/components/SmartSelect";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { LANGUAGES, LANGUAGE_PROFICIENCY } from "@/data/serviceSkills";
import { Upload, Plus, X, Camera, Search } from "lucide-react";
import { useRef, useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

const PET_OPTIONS = ["Dog", "Cat", "Bird", "Fish", "Rabbit", "Hamster", "Other"];

interface DocumentsStepProps {
  data: Record<string, any>;
  onChange: (key: string, value: any) => void;
  existingReferrers?: { name: string; phone: string }[];
}

export default function DocumentsStep({ data, onChange, existingReferrers = [] }: DocumentsStepProps) {
  const [customLang, setCustomLang] = useState("");
  const selectedLangs: { lang: string; level: string }[] = data.languages_detailed || [];
  const photoRef = useRef<HTMLInputElement>(null);

  const addLang = (lang: string) => {
    if (selectedLangs.some((l) => l.lang === lang)) return;
    onChange("languages_detailed", [...selectedLangs, { lang, level: "Basic" }]);
    onChange("languages", [...(data.languages || []), lang]);
  };

  const removeLang = (lang: string) => {
    onChange("languages_detailed", selectedLangs.filter((l) => l.lang !== lang));
    onChange("languages", (data.languages || []).filter((l: string) => l !== lang));
  };

  const setLangLevel = (lang: string, level: string) => {
    onChange("languages_detailed", selectedLangs.map((l) => l.lang === lang ? { ...l, level } : l));
  };

  const extraDocs: { file: File; preview: string; name: string }[] = data.extra_documents || [];
  const addExtraDoc = (file: File) => {
    const preview = URL.createObjectURL(file);
    onChange("extra_documents", [...extraDocs, { file, preview, name: file.name }]);
  };
  const removeExtraDoc = (idx: number) => {
    onChange("extra_documents", extraDocs.filter((_, i) => i !== idx));
  };
  const extraDocRef = useRef<HTMLInputElement>(null);


  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onChange("photo_file", file);
      onChange("photo_preview", URL.createObjectURL(file));
    }
  };
  return (
    <div className="space-y-5">
      {/* Salary & Experience */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Salary Expectation (₹)</Label>
          <SmartSelect fieldName="salary" value={data.salary_expectation || ""} onChange={(v) => onChange("salary_expectation", v)} placeholder="Select salary" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="experience">Experience (years)</Label>
          <Input id="experience" type="number" placeholder="e.g. 5" value={data.experience_years || ""} onChange={(e) => onChange("experience_years", e.target.value)} />
        </div>
      </div>

      {/* Personal Dates */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>🎂 Date of Birth</Label>
          <Input type="date" value={data.date_of_birth || ""} onChange={(e) => onChange("date_of_birth", e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>💍 Marriage Anniversary</Label>
          <Input type="date" value={data.marriage_anniversary || ""} onChange={(e) => onChange("marriage_anniversary", e.target.value)} />
        </div>
      </div>

      {/* Pet Friendly */}
      <div className="space-y-2 rounded-md border p-3">
        <div className="flex items-center justify-between">
          <Label className="text-sm font-medium">🐾 Pet Friendly?</Label>
          <Switch checked={data.pet_friendly || false} onCheckedChange={(v) => onChange("pet_friendly", v)} />
        </div>
        {data.pet_friendly && (
          <div className="space-y-1 pt-1">
            <Label className="text-xs">Types of pets she can handle</Label>
            <div className="flex flex-wrap gap-1.5">
              {PET_OPTIONS.map((pet) => (
                <Badge
                  key={pet}
                  variant={(data.pet_types_handled || []).includes(pet) ? "default" : "outline"}
                  className="cursor-pointer text-[10px]"
                  onClick={() => {
                    const current: string[] = data.pet_types_handled || [];
                    onChange("pet_types_handled", current.includes(pet) ? current.filter((p: string) => p !== pet) : [...current, pet]);
                  }}
                >
                  {pet}
                </Badge>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <Label>Languages Spoken</Label>
        {selectedLangs.length > 0 && (
          <div className="space-y-1.5">
            {selectedLangs.map(({ lang, level }) => (
              <div key={lang} className="flex items-center gap-2 rounded-md border border-border bg-muted/30 px-3 py-1.5">
                <span className="flex-1 text-sm">{lang}</span>
                <Select value={level} onValueChange={(v) => setLangLevel(lang, v)}>
                  <SelectTrigger className="h-7 w-32 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {LANGUAGE_PROFICIENCY.map((p) => (
                      <SelectItem key={p} value={p}>{p}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <button type="button" onClick={() => removeLang(lang)}>
                  <X className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {LANGUAGES.filter((l) => !selectedLangs.some((sl) => sl.lang === l)).map((lang) => (
            <Badge key={lang} variant="outline" className="cursor-pointer px-3 py-1.5 text-xs" onClick={() => addLang(lang)}>
              {lang}
            </Badge>
          ))}
        </div>
        <div className="flex gap-2">
          <Input placeholder="Add language..." value={customLang} onChange={(e) => setCustomLang(e.target.value)} className="text-xs h-8" />
          {customLang.trim() && (
            <button type="button" className="text-xs text-primary font-medium whitespace-nowrap" onClick={() => { addLang(customLang.trim()); setCustomLang(""); }}>+ Add</button>
          )}
        </div>
      </div>

      {/* Referral & Source — Revamped */}
      <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-4">
        <Label className="text-sm font-semibold">Referral & Source</Label>
        <div className="space-y-1.5">
          <Label>Lead Source *</Label>
          <Select value={data.lead_source || ""} onValueChange={(v) => {
            onChange("lead_source", v);
            onChange("referral_source_type", "");
            onChange("referral_entity_id", "");
            onChange("agency_name", "");
            onChange("lead_source_detail", "");
            if (v !== "referral") {
              onChange("referral_type", "free");
              onChange("acquisition_cost", "0");
              onChange("referred_by_name", "");
              onChange("referred_by_phone", "");
            }
          }}>
            <SelectTrigger><SelectValue placeholder="How did she find us?" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="meta_whatsapp">📱 WhatsApp Ad</SelectItem>
              <SelectItem value="meta_instagram">📸 Instagram Ad</SelectItem>
              <SelectItem value="meta_facebook">📘 Facebook Ad</SelectItem>
              <SelectItem value="referral">🤝 Referral</SelectItem>
              <SelectItem value="walk_in">🚶 Walk-in</SelectItem>
              <SelectItem value="banner_ads">📋 Banner / Poster / Pamphlet</SelectItem>
              <SelectItem value="agency_refer">🏢 Agency Refer</SelectItem>
              <SelectItem value="phone_call">📞 Phone Call</SelectItem>
              <SelectItem value="other">📝 Other</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Referral sub-type */}
        {data.lead_source === "referral" && (
          <div className="space-y-3 mt-2">
            <Label className="text-xs">Referral Source</Label>
            <Select value={data.referral_source_type || ""} onValueChange={(v) => {
              onChange("referral_source_type", v);
              onChange("referral_entity_id", "");
              onChange("referred_by_name", "");
              onChange("referred_by_phone", "");
            }}>
              <SelectTrigger><SelectValue placeholder="Who referred?" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="maid">👩 Maid Referral</SelectItem>
                <SelectItem value="client">👤 Client Referral</SelectItem>
                <SelectItem value="friends">👥 Friends / Family</SelectItem>
              </SelectContent>
            </Select>

            {/* Maid referral search */}
            {data.referral_source_type === "maid" && (
              <ReferralEntitySearch
                entityType="maid"
                data={data}
                onChange={onChange}
              />
            )}

            {/* Client referral search */}
            {data.referral_source_type === "client" && (
              <ReferralEntitySearch
                entityType="client"
                data={data}
                onChange={onChange}
              />
            )}

            {/* Friends — just name/phone */}
            {data.referral_source_type === "friends" && (
              <div className="grid gap-2 sm:grid-cols-2">
                <Input placeholder="Referrer name" value={data.referred_by_name || ""} onChange={(e) => onChange("referred_by_name", e.target.value)} />
                <Input type="tel" placeholder="Referrer phone" value={data.referred_by_phone || ""} onChange={(e) => onChange("referred_by_phone", e.target.value)} />
              </div>
            )}

            <Label className="text-xs">Referral Type</Label>
            <RadioGroup value={data.referral_type || "free"} onValueChange={(v) => {
              onChange("referral_type", v);
              if (v === "free") onChange("acquisition_cost", "0");
            }} className="flex gap-4">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <RadioGroupItem value="free" />
                Free Referral
              </label>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <RadioGroupItem value="paid" />
                Paid Referral
              </label>
            </RadioGroup>
            {(data.referral_type === "paid") && (
              <div className="space-y-1.5">
                <Label htmlFor="acq_cost">Acquisition Cost (₹)</Label>
                <Input id="acq_cost" type="number" placeholder="Cost to acquire" value={data.acquisition_cost || ""} onChange={(e) => onChange("acquisition_cost", e.target.value)} />
              </div>
            )}
          </div>
        )}

        {/* Agency refer */}
        {data.lead_source === "agency_refer" && (
          <div className="space-y-1.5 mt-2">
            <Label>Agency Name *</Label>
            <Input placeholder="Enter agency name" value={data.agency_name || ""} onChange={(e) => onChange("agency_name", e.target.value)} />
          </div>
        )}

        {/* Other — free text */}
        {data.lead_source === "other" && (
          <div className="space-y-1.5 mt-2">
            <Label>Specify Source</Label>
            <Input placeholder="Describe the source..." value={data.lead_source_detail || ""} onChange={(e) => onChange("lead_source_detail", e.target.value)} />
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="notes">Caller Notes</Label>
        <Textarea id="notes" placeholder="Any additional notes about this maid..." value={data.caller_notes || ""} onChange={(e) => onChange("caller_notes", e.target.value)} rows={3} />
      </div>

      {/* Photo & Document uploads */}
      <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-4">
        <Label className="text-sm font-semibold">Photo & Documents</Label>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => photoRef.current?.click()}
            className="flex h-20 w-20 flex-col items-center justify-center rounded-full border-2 border-dashed border-primary/40 bg-muted transition-colors hover:border-primary shrink-0"
          >
            {data.photo_preview ? (
              <img src={data.photo_preview} alt="Photo" className="h-full w-full rounded-full object-cover" />
            ) : (
              <>
                <Camera className="h-5 w-5 text-primary" />
                <span className="mt-0.5 text-[9px] text-muted-foreground">Photo</span>
              </>
            )}
          </button>
          <input ref={photoRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handlePhotoChange} />
          <p className="text-xs text-muted-foreground">Maid's profile photo (optional)</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <DocUpload docKey="aadhaar_front" label="Aadhaar Front" data={data} onChange={onChange} />
          <DocUpload docKey="aadhaar_back" label="Aadhaar Back" data={data} onChange={onChange} />
          <DocUpload docKey="maid_photo" label="ID Photo" data={data} onChange={onChange} />
        </div>

        <Label className="text-xs text-muted-foreground">Additional Documents (optional)</Label>
        <div className="flex flex-wrap gap-2">
          {extraDocs.map((doc, i) => (
            <div key={i} className="relative h-20 w-20 rounded-lg border border-border overflow-hidden">
              <img src={doc.preview} alt={doc.name} className="h-full w-full object-cover" />
              <button type="button" onClick={() => removeExtraDoc(i)} className="absolute -right-1 -top-1 rounded-full bg-destructive p-0.5 text-destructive-foreground">
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => extraDocRef.current?.click()}
            className="flex h-20 w-20 flex-col items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted/50 hover:border-primary"
          >
            <Plus className="h-4 w-4 text-muted-foreground" />
            <span className="text-[9px] text-muted-foreground">Add More</span>
          </button>
          <input ref={extraDocRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) addExtraDoc(f); }} />
        </div>
      </div>
    </div>
  );
}

function DocUpload({ docKey, label, data, onChange }: { docKey: string; label: string; data: Record<string, any>; onChange: (k: string, v: any) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const preview = data[`${docKey}_preview`];

  return (
    <div>
      <button
        type="button"
        onClick={() => ref.current?.click()}
        className="flex h-28 w-full flex-col items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted/50 transition-colors hover:border-primary"
      >
        {preview ? (
          <img src={preview} alt={label} className="h-full w-full rounded-lg object-cover" />
        ) : (
          <>
            <Upload className="h-5 w-5 text-muted-foreground" />
            <span className="mt-1 text-xs text-muted-foreground">{label}</span>
          </>
        )}
      </button>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            onChange(`${docKey}_file`, file);
            onChange(`${docKey}_preview`, URL.createObjectURL(file));
          }
        }}
      />
    </div>
  );
}

function ReferralEntitySearch({ entityType, data, onChange }: {
  entityType: "maid" | "client";
  data: Record<string, any>;
  onChange: (k: string, v: any) => void;
}) {
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!search.trim() || search.length < 2) { setResults([]); return; }
    const timer = setTimeout(async () => {
      setSearching(true);
      const table = entityType === "maid" ? "maids" : "clients";
      const nameCol = entityType === "maid" ? "name" : "client_name";
      const { data: res } = await supabase
        .from(table)
        .select(`id, ${nameCol}, phone${entityType === "maid" ? ", maid_id" : ""}`)
        .is("deleted_at", null)
        .or(`${nameCol}.ilike.%${search}%,phone.ilike.%${search}%${entityType === "maid" ? `,maid_id.ilike.%${search}%` : ""}`)
        .limit(5);
      setResults(res || []);
      setSearching(false);
    }, 400);
    return () => clearTimeout(timer);
  }, [search, entityType]);

  const label = entityType === "maid" ? "Maid" : "Client";
  const linked = data.referral_entity_id && data.referred_by_name;

  return (
    <div className="space-y-2">
      {linked && (
        <div className="flex items-center gap-2 rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-sm">
          <span>🔗 Linked: <strong>{data.referred_by_name}</strong> ({data.referred_by_phone})</span>
          <button type="button" className="text-xs text-destructive ml-auto" onClick={() => {
            onChange("referral_entity_id", "");
            onChange("referred_by_name", "");
            onChange("referred_by_phone", "");
          }}>✕ Remove</button>
        </div>
      )}
      {!linked && (
        <>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder={`Search ${label} by name, phone${entityType === "maid" ? ", or ID" : ""}...`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 text-xs"
            />
          </div>
          {results.length > 0 && (
            <div className="max-h-32 overflow-y-auto rounded-md border border-border bg-popover shadow-lg">
              {results.map((r) => {
                const name = entityType === "maid" ? r.name : r.client_name;
                return (
                  <button
                    key={r.id}
                    type="button"
                    className="w-full px-3 py-2 text-left text-xs hover:bg-accent flex justify-between"
                    onClick={() => {
                      onChange("referral_entity_id", r.id);
                      onChange("referred_by_name", name);
                      onChange("referred_by_phone", r.phone);
                      setSearch("");
                      setResults([]);
                    }}
                  >
                    <span className="font-medium">{name}</span>
                    <span className="text-muted-foreground">{r.phone}{r.maid_id ? ` · ${r.maid_id}` : ""}</span>
                  </button>
                );
              })}
            </div>
          )}
          {searching && <p className="text-xs text-muted-foreground">Searching...</p>}
          <div className="grid gap-2 sm:grid-cols-2">
            <Input placeholder={`${label} name (manual)`} value={data.referred_by_name || ""} onChange={(e) => onChange("referred_by_name", e.target.value)} />
            <Input type="tel" placeholder={`${label} phone`} value={data.referred_by_phone || ""} onChange={(e) => onChange("referred_by_phone", e.target.value)} />
          </div>
        </>
      )}
    </div>
  );
}
