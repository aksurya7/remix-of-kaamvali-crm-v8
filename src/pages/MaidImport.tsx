import { useRef, useState } from "react";
import AppLayout from "@/components/layout/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Upload,
  Download,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  FileText,
  Loader2,
  ArrowLeft,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  parseAndValidateCSV,
  importValidRows,
  buildTemplateCSV,
  ParseSummary,
  ImportResult,
  IMPORT_COLUMNS,
  VALID_SERVICES,
  VALID_WORKER_TYPES,
  VALID_WORK_TYPES,
} from "@/lib/maidImport";
import { SERVICE_LABELS } from "@/types/maid";

type Step = "upload" | "preview" | "done";

export default function MaidImport() {
  const [step, setStep] = useState<Step>("upload");
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [summary, setSummary] = useState<ParseSummary | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [showOnlyErrors, setShowOnlyErrors] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParsing(true);
    try {
      const s = await parseAndValidateCSV(file);
      setSummary(s);
      setStep("preview");
      if (s.missingColumns.length > 0) {
        toast({
          title: "Missing required columns",
          description: s.missingColumns.join(", "),
          variant: "destructive",
        });
      }
    } catch (err: any) {
      toast({ title: "Parse failed", description: err.message, variant: "destructive" });
    } finally {
      setParsing(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleImport = async () => {
    if (!summary) return;
    setImporting(true);
    try {
      const r = await importValidRows(summary.rows);
      setResult(r);
      setStep("done");
      toast({
        title: "Import complete",
        description: `${r.inserted} new, ${r.updated} updated${
          r.failed.length ? `, ${r.failed.length} failed` : ""
        }`,
      });
    } catch (err: any) {
      toast({ title: "Import error", description: err.message, variant: "destructive" });
    } finally {
      setImporting(false);
    }
  };

  const reset = () => {
    setStep("upload");
    setSummary(null);
    setResult(null);
  };

  const downloadTemplate = () => {
    const blob = new Blob([buildTemplateCSV()], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "maid_import_template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const visibleRows =
    summary?.rows.filter((r) => (showOnlyErrors ? !r.isValid : true)) || [];

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-foreground">Maid Import (CSV)</h2>
          <Button variant="outline" size="sm" onClick={downloadTemplate}>
            <Download className="mr-2 h-4 w-4" /> Download template
          </Button>
        </div>

        {/* STEP: UPLOAD */}
        {step === "upload" && (
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Step 1 — Upload CSV</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Alert>
                <FileText className="h-4 w-4" />
                <AlertTitle>Required columns (strict)</AlertTitle>
                <AlertDescription className="text-xs">
                  <code className="break-all">{IMPORT_COLUMNS.join(", ")}</code>
                  <div className="mt-2 space-y-0.5">
                    <div>• <b>services</b> — pipe-separated, e.g. <code>house_maid|cook</code></div>
                    <div>• <b>skills_*</b> / <b>skills_partner_*</b> — pipe-separated per service column</div>
                    <div>• <b>languages</b> / <b>pet_types_handled</b> — pipe-separated</div>
                    <div>• <b>available_now</b> / <b>pet_friendly</b> — true/false (or yes/no, 1/0)</div>
                    <div>• <b>available_from</b> — YYYY-MM-DD or DD/MM/YYYY</div>
                    <div>• <b>experience_years</b> — number (years)</div>
                    <div>• <b>worker_type</b> — {VALID_WORKER_TYPES.join(" | ")} (partner_name + skills_partner_* required if couple)</div>
                    <div>• <b>work_type</b> — {VALID_WORK_TYPES.join(" | ")}</div>
                    <div>• <b>photo_url / aadhaar_url / document_url</b> — http(s) URL (invalid → warning, skipped)</div>
                  </div>
                </AlertDescription>
              </Alert>

              <div
                className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed border-border p-10 transition-colors hover:border-primary/50"
                onClick={() => fileRef.current?.click()}
              >
                {parsing ? (
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                ) : (
                  <Upload className="h-8 w-8 text-muted-foreground" />
                )}
                <p className="text-sm text-muted-foreground">
                  {parsing ? "Parsing & validating…" : "Click to select your CSV file"}
                </p>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={handleFile}
                />
              </div>
            </CardContent>
          </Card>
        )}

        {/* STEP: PREVIEW */}
        {step === "preview" && summary && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-sm">Step 2 — Preview & validate</CardTitle>
              <Button variant="ghost" size="sm" onClick={reset}>
                <ArrowLeft className="mr-1 h-4 w-4" /> Re-upload
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {/* Summary chips */}
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="gap-1">
                  <FileText className="h-3 w-3" /> {summary.rows.length} rows
                </Badge>
                <Badge className="gap-1 bg-green-600 text-white hover:bg-green-600">
                  <CheckCircle2 className="h-3 w-3" /> {summary.validCount} valid
                </Badge>
                <Badge variant="destructive" className="gap-1">
                  <XCircle className="h-3 w-3" /> {summary.errorCount} errors
                </Badge>
                {summary.totalUnknownSkills > 0 && (
                  <Badge variant="secondary" className="gap-1">
                    <AlertTriangle className="h-3 w-3" />
                    {summary.totalUnknownSkills} new skills → suggestions
                  </Badge>
                )}
                <div className="ml-auto">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowOnlyErrors((v) => !v)}
                  >
                    {showOnlyErrors ? "Show all rows" : "Show only errors"}
                  </Button>
                </div>
              </div>

              {/* Header issues */}
              {summary.missingColumns.length > 0 && (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertTitle>Missing required columns</AlertTitle>
                  <AlertDescription>{summary.missingColumns.join(", ")}</AlertDescription>
                </Alert>
              )}
              {summary.extraColumns.length > 0 && (
                <Alert>
                  <AlertTriangle className="h-4 w-4" />
                  <AlertTitle>Unknown columns ignored</AlertTitle>
                  <AlertDescription>{summary.extraColumns.join(", ")}</AlertDescription>
                </Alert>
              )}

              {/* Rows table */}
              <div className="max-h-[60vh] overflow-auto rounded-lg border border-border">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-muted">
                    <tr className="border-b border-border">
                      <th className="p-2 text-left">#</th>
                      <th className="p-2 text-left">Status</th>
                      <th className="p-2 text-left">Name</th>
                      <th className="p-2 text-left">Phone</th>
                      <th className="p-2 text-left">Services</th>
                      <th className="p-2 text-left">Skills</th>
                      <th className="p-2 text-left">Partner skills</th>
                      <th className="p-2 text-left">Languages</th>
                      <th className="p-2 text-left">Exp</th>
                      <th className="p-2 text-left">Avail</th>
                      <th className="p-2 text-left">Pets</th>
                      <th className="p-2 text-left">Worker</th>
                      <th className="p-2 text-left">Salary</th>
                      <th className="p-2 text-left">Issues</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.map((r) => {
                      const partnerSkillTotal = Object.values(
                        r.data.partner_skills_detailed
                      ).reduce((s, v) => s + (v?.length || 0), 0);
                      return (
                      <tr
                        key={r.rowNumber}
                        className={`border-b border-border ${
                          r.isValid ? "" : "bg-destructive/5"
                        }`}
                      >
                        <td className="p-2 text-muted-foreground">{r.rowNumber}</td>
                        <td className="p-2">
                          {r.isValid ? (
                            <CheckCircle2 className="h-4 w-4 text-green-600" />
                          ) : (
                            <XCircle className="h-4 w-4 text-destructive" />
                          )}
                        </td>
                        <td className="p-2 font-medium">{r.data.name || "—"}</td>
                        <td className="p-2">{r.data.phone || "—"}</td>
                        <td className="p-2">
                          {r.data.services.length > 0
                            ? r.data.services
                                .map((s) => SERVICE_LABELS[s] || s)
                                .join(", ")
                            : "—"}
                        </td>
                        <td className="p-2">
                          {Object.entries(r.data.skills)
                            .map(([k, v]) => `${k}: ${v?.length || 0}`)
                            .join(" · ") || "—"}
                          {r.unknownSkills.filter((u) => !u.partner).length > 0 && (
                            <Badge variant="secondary" className="ml-1 text-[10px]">
                              +{r.unknownSkills.filter((u) => !u.partner).length} new
                            </Badge>
                          )}
                        </td>
                        <td className="p-2">
                          {r.data.worker_type === "couple"
                            ? partnerSkillTotal > 0
                              ? Object.entries(r.data.partner_skills_detailed)
                                  .map(([k, v]) => `${k}: ${v?.length || 0}`)
                                  .join(" · ")
                              : "—"
                            : "n/a"}
                          {r.unknownSkills.filter((u) => u.partner).length > 0 && (
                            <Badge variant="secondary" className="ml-1 text-[10px]">
                              +{r.unknownSkills.filter((u) => u.partner).length} new
                            </Badge>
                          )}
                        </td>
                        <td className="p-2">
                          {r.data.languages.length > 0
                            ? r.data.languages.join(", ")
                            : "—"}
                        </td>
                        <td className="p-2">
                          {r.data.experience_years !== null
                            ? `${r.data.experience_years}y`
                            : "—"}
                        </td>
                        <td className="p-2">
                          {r.data.available_now === true && "Now"}
                          {r.data.available_now === false &&
                            (r.data.available_from || "Later")}
                          {r.data.available_now === null && "—"}
                        </td>
                        <td className="p-2">
                          {r.data.pet_friendly === true
                            ? r.data.pet_types_handled.length > 0
                              ? `Yes (${r.data.pet_types_handled.join(", ")})`
                              : "Yes"
                            : r.data.pet_friendly === false
                            ? "No"
                            : "—"}
                        </td>
                        <td className="p-2">{r.data.worker_type}</td>
                        <td className="p-2">
                          {r.data.salary_min || "?"}–{r.data.salary_max || "?"}
                        </td>
                        <td className="p-2">
                          {r.errors.length > 0 && (
                            <div className="space-y-0.5">
                              {r.errors.map((e, i) => (
                                <div key={i} className="text-destructive">
                                  • {e}
                                </div>
                              ))}
                            </div>
                          )}
                          {r.warnings.length > 0 && (
                            <div className="mt-1 space-y-0.5">
                              {r.warnings.map((w, i) => (
                                <div key={i} className="text-amber-600">
                                  ⚠ {w}
                                </div>
                              ))}
                            </div>
                          )}
                        </td>
                      </tr>
                      );
                    })}
                    {visibleRows.length === 0 && (
                      <tr>
                        <td colSpan={14} className="p-6 text-center text-muted-foreground">
                          No rows to show.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button variant="outline" onClick={reset}>
                  Cancel
                </Button>
                <Button
                  onClick={handleImport}
                  disabled={importing || summary.validCount === 0}
                >
                  {importing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Import {summary.validCount} valid row
                  {summary.validCount === 1 ? "" : "s"}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* STEP: DONE */}
        {step === "done" && result && (
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Step 3 — Result</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <Badge className="gap-1 bg-green-600 text-white hover:bg-green-600">
                  <CheckCircle2 className="h-3 w-3" /> {result.inserted} inserted
                </Badge>
                {result.updated > 0 && (
                  <Badge className="gap-1 bg-blue-600 text-white hover:bg-blue-600">
                    <CheckCircle2 className="h-3 w-3" /> {result.updated} updated
                  </Badge>
                )}
                {result.failed.length > 0 && (
                  <Badge variant="destructive" className="gap-1">
                    <XCircle className="h-3 w-3" /> {result.failed.length} failed
                  </Badge>
                )}
                {result.suggestionsLogged > 0 && (
                  <Badge variant="secondary">
                    {result.suggestionsLogged} new values sent to suggestions
                  </Badge>
                )}
              </div>

              {result.failed.length > 0 && (
                <div className="space-y-1 rounded-md border border-border p-3">
                  <p className="text-xs font-medium">Failures</p>
                  {result.failed.map((f, i) => (
                    <p key={i} className="text-xs text-destructive">
                      Row {f.rowNumber}: {f.message}
                    </p>
                  ))}
                </div>
              )}

              <div className="flex justify-end">
                <Button onClick={reset}>Import another file</Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </AppLayout>
  );
}
