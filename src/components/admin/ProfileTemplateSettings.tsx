import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Save, Eye } from "lucide-react";
import { DEFAULT_TEMPLATE, ProfileTemplate, generateMaidPDF } from "@/lib/pdfProfile";
import { mockMaids } from "@/data/mockData";

export default function ProfileTemplateSettings() {
  const [template, setTemplate] = useState<ProfileTemplate>(DEFAULT_TEMPLATE);
  const { toast } = useToast();

  useEffect(() => {
    const saved = localStorage.getItem("profile_template");
    if (saved) setTemplate(JSON.parse(saved));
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
    </div>
  );
}
