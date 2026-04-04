import { useState, useRef } from "react";
import AppLayout from "@/components/layout/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Upload, FileText, Check, AlertTriangle, Download } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import Papa from "papaparse";

interface UploadResult {
  total: number;
  success: number;
  errors: string[];
}

const MAID_TEMPLATE = `name,phone,age,gender,work_area,current_address,services,work_type,work_hours,salary_expectation,experience_years,languages,lead_source
Sunita Devi,9876543210,32,female,Andheri,Goregaon East,"house_maid,cook",full_time,10,15000,5,"Hindi,Marathi",whatsapp_ad
Rekha Patil,9876543211,28,female,Thane,Thane West,cook,part_time,8,12000,7,"Hindi,English",referral`;

const CLIENT_TEMPLATE = `client_name,phone,location,services_needed,budget_min,budget_max,hours_needed,timing,bhk,num_persons,live_in
Mr. Sharma,9898989898,Dindoshi,"house_maid,cook",16000,17000,10,9 AM to 6 PM,2BHK,1,false
Mrs. Mehta,9797979797,Thane,house_maid,16000,17000,10,9 AM to 6 PM,2BHK,2,false`;

export default function BulkUpload() {
  const [tab, setTab] = useState("maids");
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<UploadResult | null>(null);
  const [previewData, setPreviewData] = useState<any[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        setPreviewData(results.data as any[]);
        setResult(null);
      },
      error: () => {
        toast({ title: "Error", description: "Failed to parse CSV file", variant: "destructive" });
      },
    });
  };

  const handleUpload = async () => {
    if (previewData.length === 0) return;
    setUploading(true);
    const errors: string[] = [];
    let success = 0;

    for (let i = 0; i < previewData.length; i++) {
      const row = previewData[i];
      try {
        if (tab === "maids") {
          const { error } = await supabase.from("maids").insert({
            name: row.name?.trim(),
            phone: row.phone?.trim(),
            age: row.age ? parseInt(row.age) : null,
            gender: row.gender?.trim() || "female",
            work_area: row.work_area?.trim() || "Not specified",
            current_address: row.current_address?.trim() || "Not specified",
            services: row.services?.split(",").map((s: string) => s.trim()) || [],
            work_type: row.work_type?.trim() || "full_time",
            work_hours: row.work_hours?.trim() || "8",
            salary_expectation: row.salary_expectation ? parseInt(row.salary_expectation) : null,
            experience_years: row.experience_years ? parseInt(row.experience_years) : null,
            languages: row.languages?.split(",").map((l: string) => l.trim()) || [],
            lead_source: row.lead_source?.trim() || "other",
          });
          if (error) throw error;
        } else {
          const { error } = await supabase.from("clients").insert({
            client_name: row.client_name?.trim(),
            phone: row.phone?.trim(),
            location: row.location?.trim() || "Not specified",
            services_needed: row.services_needed?.split(",").map((s: string) => s.trim()) || [],
            budget_min: row.budget_min ? parseInt(row.budget_min) : 0,
            budget_max: row.budget_max ? parseInt(row.budget_max) : 0,
            hours_needed: row.hours_needed?.trim() || "8",
            timing: row.timing?.trim(),
            bhk: row.bhk?.trim(),
            num_persons: row.num_persons ? parseInt(row.num_persons) : 1,
            live_in: row.live_in === "true",
          });
          if (error) throw error;
        }
        success++;
      } catch (err: any) {
        errors.push(`Row ${i + 2}: ${err.message || "Unknown error"}`);
      }
    }

    setResult({ total: previewData.length, success, errors });
    setUploading(false);
    if (success > 0) {
      toast({ title: "Upload Complete", description: `${success} records imported successfully` });
    }
  };

  const downloadTemplate = () => {
    const csv = tab === "maids" ? MAID_TEMPLATE : CLIENT_TEMPLATE;
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${tab}_template.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-3xl">
        <h2 className="mb-4 text-xl font-bold text-foreground">Bulk Upload</h2>

        <Tabs value={tab} onValueChange={(v) => { setTab(v); setPreviewData([]); setResult(null); }}>
          <TabsList className="mb-4">
            <TabsTrigger value="maids">Upload Maids</TabsTrigger>
            <TabsTrigger value="clients">Upload Clients</TabsTrigger>
          </TabsList>

          <TabsContent value={tab}>
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Import {tab === "maids" ? "Maid Profiles" : "Client Requirements"} from CSV</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Button variant="outline" size="sm" onClick={downloadTemplate}>
                  <Download className="mr-2 h-4 w-4" /> Download CSV Template
                </Button>

                <div
                  className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed border-border p-8 transition-colors hover:border-primary/50"
                  onClick={() => fileRef.current?.click()}
                >
                  <Upload className="h-8 w-8 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">Click to select CSV file</p>
                  <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={handleFile} />
                </div>

                {previewData.length > 0 && (
                  <>
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-primary" />
                      <span className="text-sm font-medium">{previewData.length} records found</span>
                    </div>

                    <div className="max-h-48 overflow-auto rounded-lg border border-border">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b border-border bg-muted">
                            {Object.keys(previewData[0]).slice(0, 5).map((key) => (
                              <th key={key} className="p-2 text-left font-medium">{key}</th>
                            ))}
                            {Object.keys(previewData[0]).length > 5 && <th className="p-2">...</th>}
                          </tr>
                        </thead>
                        <tbody>
                          {previewData.slice(0, 5).map((row, i) => (
                            <tr key={i} className="border-b border-border">
                              {Object.values(row).slice(0, 5).map((val, j) => (
                                <td key={j} className="max-w-[120px] truncate p-2">{String(val)}</td>
                              ))}
                              {Object.keys(row).length > 5 && <td className="p-2 text-muted-foreground">...</td>}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <Button onClick={handleUpload} disabled={uploading} className="w-full">
                      {uploading ? "Uploading..." : `Import ${previewData.length} Records`}
                    </Button>
                  </>
                )}

                {result && (
                  <div className="space-y-2 rounded-lg border border-border p-4">
                    <div className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-secondary" />
                      <span className="text-sm font-medium">{result.success}/{result.total} imported successfully</span>
                    </div>
                    {result.errors.length > 0 && (
                      <div className="space-y-1">
                        <div className="flex items-center gap-1 text-destructive">
                          <AlertTriangle className="h-3 w-3" />
                          <span className="text-xs font-medium">{result.errors.length} errors:</span>
                        </div>
                        {result.errors.slice(0, 5).map((err, i) => (
                          <p key={i} className="text-xs text-muted-foreground">{err}</p>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
