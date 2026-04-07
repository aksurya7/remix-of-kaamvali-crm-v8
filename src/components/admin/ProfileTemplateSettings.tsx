import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Save, Eye, Code } from "lucide-react";
import { DEFAULT_TEMPLATE, ProfileTemplate, generateMaidPDF } from "@/lib/pdfProfile";
import { mockMaids } from "@/data/mockData";
import { supabase } from "@/integrations/supabase/client";

const TEMPLATE_VARIABLES = [
  "{{name}}", "{{maid_id}}", "{{photo_url}}", "{{age}}", "{{location}}",
  "{{skills}}", "{{experience}}", "{{salary}}", "{{services}}", "{{languages}}",
  "{{work_type}}", "{{work_hours}}", "{{gender}}", "{{religion}}", "{{phone}}",
];

export default function ProfileTemplateSettings() {
  const [template, setTemplate] = useState<ProfileTemplate>(DEFAULT_TEMPLATE);
  const [htmlTemplate, setHtmlTemplate] = useState("");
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
    toast({ title: "Template Saved", description: "Profile PDF template updated" });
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
      "{{name}}": "Sunita Sharma",
      "{{maid_id}}": "HM-MUM-8-001",
      "{{photo_url}}": "",
      "{{age}}": "32",
      "{{location}}": "Andheri, Mumbai",
      "{{skills}}": "Sweeping, Mopping, Dusting, Utensil Cleaning",
      "{{experience}}": "5 years",
      "{{salary}}": "₹15,000",
      "{{services}}": "House Maid, Cook",
      "{{languages}}": "Hindi, Marathi",
      "{{work_type}}": "Full Time",
      "{{work_hours}}": "8",
      "{{gender}}": "Female",
      "{{religion}}": "Hindu",
      "{{phone}}": "9876543210",
    };
    let rendered = htmlTemplate;
    Object.entries(sample).forEach(([k, v]) => {
      rendered = rendered.split(k).join(v);
    });
    const win = window.open("", "_blank");
    if (win) {
      win.document.write(rendered);
      win.document.close();
    }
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
          <CardTitle className="text-sm">PDF Profile Template — Choose Fields to Show</CardTitle>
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

      <Card>
        <CardHeader>
          <CardTitle className="text-sm flex items-center gap-2">
            <Code className="h-4 w-4" /> Custom HTML PDF Template
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Paste custom HTML/CSS to generate PDF profiles. Use variables below to inject maid data.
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
            onChange={(e) => setHtmlTemplate(e.target.value)}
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
