import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Save, Eye, Code, Layout } from "lucide-react";
import { DEFAULT_TEMPLATE, ProfileTemplate, generateMaidPDF } from "@/lib/pdfProfile";
import { mockMaids } from "@/data/mockData";
import { supabase } from "@/integrations/supabase/client";

// All available template variables — update this when new maid fields are added
const TEMPLATE_VARIABLES = [
  "{{name}}", "{{maid_id}}", "{{photo_url}}", "{{age}}", "{{gender}}",
  "{{phone}}", "{{alt_phone}}", "{{email}}", "{{location}}", "{{current_address}}",
  "{{native_place}}", "{{religion}}", "{{languages}}", "{{services}}",
  "{{skills}}", "{{experience}}", "{{salary}}", "{{work_type}}", "{{work_hours}}",
  "{{start_time}}", "{{end_time}}", "{{aadhaar}}",
  "{{cook_diet_type}}", "{{cook_cuisines}}", "{{cook_best_dishes}}",
  "{{lead_source}}", "{{referred_by}}", "{{caller_notes}}",
  "{{status}}", "{{created_at}}", "{{documents}}",
];

const PREMADE_TEMPLATES: { name: string; description: string; html: string }[] = [
  {
    name: "Clean Minimal",
    description: "White background, simple layout, photo left, details right",
    html: `<!DOCTYPE html>
<html><head><style>
  body { font-family: 'Segoe UI', Arial, sans-serif; margin: 40px; color: #333; }
  .header { display: flex; gap: 24px; margin-bottom: 24px; }
  .photo { width: 120px; height: 150px; object-fit: cover; border-radius: 8px; border: 1px solid #ddd; }
  .name { font-size: 24px; font-weight: 700; margin: 0; }
  .id { color: #888; font-size: 12px; }
  .section { margin-top: 20px; }
  .section h3 { font-size: 14px; color: #555; border-bottom: 1px solid #eee; padding-bottom: 4px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 24px; margin-top: 8px; }
  .label { font-size: 11px; color: #999; } .value { font-size: 13px; font-weight: 500; }
</style></head><body>
  <div class="header">
    <img class="photo" src="{{photo_url}}" alt="Photo" onerror="this.style.display='none'" />
    <div>
      <p class="name">{{name}}</p>
      <p class="id">ID: {{maid_id}}</p>
      <p style="margin-top:8px;font-size:13px;">{{services}}</p>
    </div>
  </div>
  <div class="section"><h3>Personal Details</h3>
    <div class="grid">
      <div><p class="label">Age</p><p class="value">{{age}}</p></div>
      <div><p class="label">Gender</p><p class="value">{{gender}}</p></div>
      <div><p class="label">Religion</p><p class="value">{{religion}}</p></div>
      <div><p class="label">Languages</p><p class="value">{{languages}}</p></div>
      <div><p class="label">Native Place</p><p class="value">{{native_place}}</p></div>
      <div><p class="label">Phone</p><p class="value">{{phone}}</p></div>
    </div>
  </div>
  <div class="section"><h3>Work Details</h3>
    <div class="grid">
      <div><p class="label">Location</p><p class="value">{{location}}</p></div>
      <div><p class="label">Experience</p><p class="value">{{experience}}</p></div>
      <div><p class="label">Work Type</p><p class="value">{{work_type}}</p></div>
      <div><p class="label">Hours</p><p class="value">{{work_hours}}</p></div>
      <div><p class="label">Salary</p><p class="value">{{salary}}</p></div>
      <div><p class="label">Skills</p><p class="value">{{skills}}</p></div>
    </div>
  </div>
  <div class="section"><h3>Cook Details</h3>
    <div class="grid">
      <div><p class="label">Diet Type</p><p class="value">{{cook_diet_type}}</p></div>
      <div><p class="label">Cuisines</p><p class="value">{{cook_cuisines}}</p></div>
      <div><p class="label">Best Dishes</p><p class="value">{{cook_best_dishes}}</p></div>
    </div>
  </div>
</body></html>`,
  },
  {
    name: "Professional Card",
    description: "Bordered card with colored header bar and organized grid",
    html: `<!DOCTYPE html>
<html><head><style>
  body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background: #f5f5f5; }
  .card { background: white; border-radius: 12px; overflow: hidden; max-width: 600px; margin: auto; box-shadow: 0 2px 12px rgba(0,0,0,0.1); }
  .header-bar { background: #f97316; color: white; padding: 16px 24px; }
  .header-bar h1 { margin: 0; font-size: 20px; } .header-bar p { margin: 4px 0 0; opacity: 0.9; font-size: 12px; }
  .body { padding: 24px; }
  .photo-row { display: flex; gap: 20px; margin-bottom: 20px; align-items: center; }
  .photo { width: 100px; height: 120px; object-fit: cover; border-radius: 8px; }
  .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .info-item { padding: 8px 12px; background: #fafafa; border-radius: 6px; }
  .info-item .lbl { font-size: 10px; color: #999; text-transform: uppercase; letter-spacing: 0.5px; }
  .info-item .val { font-size: 13px; font-weight: 600; color: #333; margin-top: 2px; }
  .skills-section { margin-top: 16px; padding: 12px; background: #fff7ed; border-radius: 8px; }
  .skills-section h3 { margin: 0 0 8px; font-size: 13px; color: #f97316; }
</style></head><body>
  <div class="card">
    <div class="header-bar"><h1>{{name}}</h1><p>{{maid_id}} · {{services}}</p></div>
    <div class="body">
      <div class="photo-row">
        <img class="photo" src="{{photo_url}}" alt="" onerror="this.style.display='none'" />
        <div>
          <p style="font-size:13px;margin:0;">📍 {{location}}</p>
          <p style="font-size:13px;margin:4px 0;">💰 {{salary}}</p>
          <p style="font-size:13px;margin:0;">⏰ {{work_type}} · {{work_hours}} hrs</p>
        </div>
      </div>
      <div class="info-grid">
        <div class="info-item"><p class="lbl">Age</p><p class="val">{{age}}</p></div>
        <div class="info-item"><p class="lbl">Gender</p><p class="val">{{gender}}</p></div>
        <div class="info-item"><p class="lbl">Religion</p><p class="val">{{religion}}</p></div>
        <div class="info-item"><p class="lbl">Languages</p><p class="val">{{languages}}</p></div>
        <div class="info-item"><p class="lbl">Experience</p><p class="val">{{experience}}</p></div>
        <div class="info-item"><p class="lbl">Native Place</p><p class="val">{{native_place}}</p></div>
        <div class="info-item"><p class="lbl">Phone</p><p class="val">{{phone}}</p></div>
        <div class="info-item"><p class="lbl">Aadhaar</p><p class="val">{{aadhaar}}</p></div>
      </div>
      <div class="skills-section"><h3>Skills</h3><p style="font-size:12px;margin:0;">{{skills}}</p></div>
    </div>
  </div>
</body></html>`,
  },
  {
    name: "Modern Resume",
    description: "Two-column layout with sidebar for photo/contact and main area for skills",
    html: `<!DOCTYPE html>
<html><head><style>
  body { font-family: 'Segoe UI', sans-serif; margin: 0; padding: 0; }
  .container { display: flex; min-height: 100vh; }
  .sidebar { width: 220px; background: #1a1a2e; color: white; padding: 30px 20px; }
  .sidebar img { width: 100%; border-radius: 8px; margin-bottom: 16px; }
  .sidebar h2 { font-size: 18px; margin: 0 0 4px; } .sidebar .sub { font-size: 11px; opacity: 0.7; }
  .sidebar .contact { margin-top: 20px; font-size: 12px; }
  .sidebar .contact p { margin: 6px 0; }
  .main { flex: 1; padding: 30px; }
  .main h1 { font-size: 22px; color: #1a1a2e; margin: 0 0 4px; }
  .main .tagline { color: #888; font-size: 13px; margin-bottom: 20px; }
  .section { margin-bottom: 20px; }
  .section h3 { font-size: 14px; color: #f97316; margin: 0 0 8px; border-bottom: 2px solid #f97316; padding-bottom: 4px; display: inline-block; }
  .detail-row { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid #f0f0f0; font-size: 13px; }
  .detail-row .lbl { color: #888; } .detail-row .val { font-weight: 600; }
</style></head><body>
  <div class="container">
    <div class="sidebar">
      <img src="{{photo_url}}" alt="" onerror="this.style.display='none'" />
      <h2>{{name}}</h2>
      <p class="sub">{{maid_id}}</p>
      <div class="contact">
        <p>📞 {{phone}}</p>
        <p>📍 {{location}}</p>
        <p>🏡 {{native_place}}</p>
        <p>🕌 {{religion}}</p>
        <p>🗣️ {{languages}}</p>
      </div>
    </div>
    <div class="main">
      <h1>{{name}}</h1>
      <p class="tagline">{{services}} · {{work_type}}</p>
      <div class="section"><h3>Work Details</h3>
        <div class="detail-row"><span class="lbl">Experience</span><span class="val">{{experience}}</span></div>
        <div class="detail-row"><span class="lbl">Salary</span><span class="val">{{salary}}</span></div>
        <div class="detail-row"><span class="lbl">Hours</span><span class="val">{{work_hours}} hrs</span></div>
        <div class="detail-row"><span class="lbl">Timing</span><span class="val">{{start_time}} - {{end_time}}</span></div>
      </div>
      <div class="section"><h3>Skills</h3><p style="font-size:13px;">{{skills}}</p></div>
      <div class="section"><h3>Cook Details</h3>
        <div class="detail-row"><span class="lbl">Diet</span><span class="val">{{cook_diet_type}}</span></div>
        <div class="detail-row"><span class="lbl">Cuisines</span><span class="val">{{cook_cuisines}}</span></div>
        <div class="detail-row"><span class="lbl">Best Dishes</span><span class="val">{{cook_best_dishes}}</span></div>
      </div>
    </div>
  </div>
</body></html>`,
  },
  {
    name: "Compact List",
    description: "Dense single-column layout, ideal for printing multiple profiles",
    html: `<!DOCTYPE html>
<html><head><style>
  body { font-family: Arial, sans-serif; margin: 20px; font-size: 12px; color: #333; }
  .profile { border: 1px solid #ddd; border-radius: 8px; padding: 16px; margin-bottom: 12px; page-break-inside: avoid; }
  .top { display: flex; gap: 12px; align-items: center; margin-bottom: 12px; }
  .photo { width: 60px; height: 70px; object-fit: cover; border-radius: 4px; }
  .name { font-size: 16px; font-weight: 700; margin: 0; }
  .meta { color: #666; font-size: 11px; margin: 2px 0; }
  table { width: 100%; border-collapse: collapse; }
  td { padding: 4px 8px; border-bottom: 1px solid #f0f0f0; }
  td:first-child { color: #888; width: 120px; }
</style></head><body>
  <div class="profile">
    <div class="top">
      <img class="photo" src="{{photo_url}}" alt="" onerror="this.style.display='none'" />
      <div>
        <p class="name">{{name}}</p>
        <p class="meta">{{maid_id}} · {{services}}</p>
        <p class="meta">📍 {{location}} · 💰 {{salary}}</p>
      </div>
    </div>
    <table>
      <tr><td>Age / Gender</td><td>{{age}} / {{gender}}</td></tr>
      <tr><td>Religion</td><td>{{religion}}</td></tr>
      <tr><td>Languages</td><td>{{languages}}</td></tr>
      <tr><td>Experience</td><td>{{experience}}</td></tr>
      <tr><td>Work Type</td><td>{{work_type}} · {{work_hours}} hrs</td></tr>
      <tr><td>Skills</td><td>{{skills}}</td></tr>
      <tr><td>Native Place</td><td>{{native_place}}</td></tr>
      <tr><td>Phone</td><td>{{phone}}</td></tr>
    </table>
  </div>
</body></html>`,
  },
];

export default function ProfileTemplateSettings() {
  const [template, setTemplate] = useState<ProfileTemplate>(DEFAULT_TEMPLATE);
  const [htmlTemplate, setHtmlTemplate] = useState("");
  const [selectedPremade, setSelectedPremade] = useState<number | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    const saved = localStorage.getItem("profile_template");
    if (saved) setTemplate(JSON.parse(saved));

    supabase.from("company_settings").select("pdf_html_template").limit(1).maybeSingle().then(({ data }) => {
      if ((data as any)?.pdf_html_template) setHtmlTemplate((data as any).pdf_html_template);
    });
  }, []);

  const update = (key: keyof ProfileTemplate, value: any) =>
    setTemplate((prev) => ({ ...prev, [key]: value }));

  const save = () => {
    localStorage.setItem("profile_template", JSON.stringify(template));
    toast({ title: "Template Saved", description: "Maid profile template updated" });
  };

  const preview = () => {
    if (mockMaids.length) generateMaidPDF(mockMaids[0], template);
  };

  const saveHtmlTemplate = async () => {
    const { error } = await supabase.from("company_settings").update({ pdf_html_template: htmlTemplate } as any).neq("id", "00000000-0000-0000-0000-000000000000");
    if (!error) {
      toast({ title: "HTML Template Saved", description: "Custom PDF template updated" });
    } else {
      toast({ title: "Error", description: "Failed to save template", variant: "destructive" });
    }
  };

  const previewHtml = () => {
    const sample: Record<string, string> = {
      "{{name}}": "Sunita Sharma", "{{maid_id}}": "HM-MUM-8-001",
      "{{photo_url}}": "", "{{age}}": "32", "{{gender}}": "Female",
      "{{location}}": "Andheri, Mumbai", "{{current_address}}": "Room 12, Andheri East",
      "{{native_place}}": "Bihar", "{{religion}}": "Hindu",
      "{{skills}}": "Sweeping, Mopping, Dusting, Utensil Cleaning",
      "{{experience}}": "5 years", "{{salary}}": "₹15,000",
      "{{services}}": "House Maid, Cook", "{{languages}}": "Hindi, Marathi",
      "{{work_type}}": "Full Time", "{{work_hours}}": "8",
      "{{phone}}": "9876543210", "{{alt_phone}}": "9876543211",
      "{{email}}": "sunita@example.com", "{{aadhaar}}": "XXXX-XXXX-1234",
      "{{cook_diet_type}}": "Both", "{{cook_cuisines}}": "North Indian, South Indian",
      "{{cook_best_dishes}}": "Dal Makhani, Biryani",
      "{{lead_source}}": "Referral", "{{referred_by}}": "Meena Devi",
      "{{caller_notes}}": "Experienced and reliable",
      "{{start_time}}": "9:00 AM", "{{end_time}}": "5:00 PM",
      "{{status}}": "Active", "{{created_at}}": "2024-01-15",
      "{{documents}}": "Aadhaar uploaded",
    };
    let rendered = htmlTemplate;
    Object.entries(sample).forEach(([k, v]) => {
      rendered = rendered.split(k).join(v);
    });
    // Render in a sandboxed (script-less, opaque-origin) frame so stored HTML cannot run code
    const win = window.open("", "_blank");
    if (win) {
      const frame = win.document.createElement("iframe");
      frame.setAttribute("sandbox", "");
      frame.style.cssText = "border:0;width:100vw;height:100vh;position:fixed;inset:0";
      frame.srcdoc = rendered;
      win.document.body.style.margin = "0";
      win.document.body.appendChild(frame);
    }
  };

  const loadPremade = (index: number) => {
    setHtmlTemplate(PREMADE_TEMPLATES[index].html);
    setSelectedPremade(index);
    toast({ title: `Loaded "${PREMADE_TEMPLATES[index].name}" template` });
  };

  const toggleFields: { key: keyof ProfileTemplate; label: string }[] = [
    { key: "showPhoto", label: "Show Photo" },
    { key: "showAge", label: "Show Age" },
    { key: "showReligion", label: "Show Religion" },
    { key: "showLanguages", label: "Show Languages" },
    { key: "showExperience", label: "Show Experience" },
    { key: "showSalary", label: "Show Salary Expectation" },
    { key: "showSkills", label: "Show Skills" },
    { key: "showCookDetails", label: "Show Cook Details" },
    { key: "showWorkDetails", label: "Show Work Details" },
    { key: "showReferral", label: "Show Referral Info" },
    { key: "showPerformance", label: "Show Performance Stats" },
  ];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Maid Profile Template — Choose Fields to Show</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2">
            {toggleFields.map(({ key, label }) => (
              <div key={key} className="flex items-center justify-between rounded-lg border border-border p-3">
                <Label className="text-sm">{label}</Label>
                <Switch
                  checked={template[key] as boolean}
                  onCheckedChange={(v) => update(key, v)}
                />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Terms & Conditions (Last Page of PDF)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Textarea
            value={template.termsText}
            onChange={(e) => update("termsText", e.target.value)}
            rows={8}
            placeholder="Enter your terms and conditions..."
          />
          <div className="flex gap-2">
            <Button onClick={save} size="sm">
              <Save className="mr-1 h-3 w-3" /> Save Template
            </Button>
            <Button onClick={preview} variant="outline" size="sm">
              <Eye className="mr-1 h-3 w-3" /> Preview with Sample
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Ready-made templates */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm flex items-center gap-2">
            <Layout className="h-4 w-4" /> Ready-Made HTML Templates
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Click a template to load it into the editor below. You can customize it after loading.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {PREMADE_TEMPLATES.map((t, i) => (
              <button
                key={i}
                type="button"
                onClick={() => loadPremade(i)}
                className={`rounded-lg border p-3 text-left transition-colors hover:bg-accent ${
                  selectedPremade === i ? "border-primary bg-primary/5" : "border-border"
                }`}
              >
                <p className="text-sm font-medium">{t.name}</p>
                <p className="text-[10px] text-muted-foreground">{t.description}</p>
              </button>
            ))}
            <button
              type="button"
              onClick={() => { setHtmlTemplate(""); setSelectedPremade(null); }}
              className={`rounded-lg border p-3 text-left transition-colors hover:bg-accent ${
                selectedPremade === null && htmlTemplate === "" ? "border-primary bg-primary/5" : "border-border"
              }`}
            >
              <p className="text-sm font-medium">✏️ Custom</p>
              <p className="text-[10px] text-muted-foreground">Write your own HTML/CSS from scratch</p>
            </button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm flex items-center gap-2">
            <Code className="h-4 w-4" /> Custom HTML PDF Template
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Paste or edit HTML/CSS to generate PDF profiles. Use variables below to inject maid data.
          </p>
          <div className="flex flex-wrap gap-1">
            {TEMPLATE_VARIABLES.map((v) => (
              <Badge key={v} variant="outline" className="text-[10px] font-mono cursor-pointer" onClick={() => {
                navigator.clipboard.writeText(v);
                toast({ title: "Copied!", description: v });
              }}>
                {v}
              </Badge>
            ))}
          </div>
          <Textarea
            value={htmlTemplate}
            onChange={(e) => { setHtmlTemplate(e.target.value); setSelectedPremade(null); }}
            rows={12}
            placeholder={`<html>\n<head><style>body { font-family: Arial; }</style></head>\n<body>\n  <h1>{{name}}</h1>\n  <p>ID: {{maid_id}}</p>\n  <p>Services: {{services}}</p>\n</body>\n</html>`}
            className="font-mono text-xs"
          />
          <div className="flex gap-2">
            <Button onClick={saveHtmlTemplate} size="sm">
              <Save className="mr-1 h-3 w-3" /> Save HTML Template
            </Button>
            <Button onClick={previewHtml} variant="outline" size="sm" disabled={!htmlTemplate}>
              <Eye className="mr-1 h-3 w-3" /> Preview
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
