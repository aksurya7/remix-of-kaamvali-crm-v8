import { useRef, useState, useMemo } from "react";
import AppLayout from "@/components/layout/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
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
  Phone,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  validateClientRows,
  importValidClientRows,
  buildClientTemplateCSV,
  ClientParseSummary,
  ParsedClientRow,
  ClientImportResult,
  CLIENT_IMPORT_COLUMNS,
} from "@/lib/clientImport";
import { parseRawFile, applyMapping, autoMap } from "@/lib/importParse";
import FieldMappingStep from "@/components/import/FieldMappingStep";
import DuplicateModeSelect, {
  DuplicateMode,
} from "@/components/import/DuplicateModeSelect";
import { SERVICE_LABELS } from "@/types/maid";

type Step = "upload" | "mapping" | "preview" | "done";

const FIELD_LABELS: Record<string, string> = {
  client_name: "Client Name",
  phone: "Phone (10-digit mobile)",
  requirement_service: "Service Needed",
  required_skills_house_maid: "Required — House maid skills",
  required_skills_cook: "Required — Cook skills",
  required_skills_babysitter: "Required — Babysitter skills",
  required_skills_patient_care: "Required — Patient care skills",
  budget_min: "Budget (min)",
  budget_max: "Budget (max)",
  location: "Location / Area",
  urgency: "Urgency",
  lead_source: "Lead Source",
  work_type: "Work Type",
  hours_needed: "Hours Needed",
  payment_screenshot_url: "Payment Screenshot URL",
  contract_document_url: "Contract Document URL",
};

const ALIASES: Record<string, string> = {
  name: "client_name",
  fullname: "client_name",
  customer: "client_name",
  customername: "client_name",
  mobile: "phone",
  mobilenumber: "phone",
  contact: "phone",
  whatsapp: "phone",
  service: "requirement_service",
  servicetype: "requirement_service",
  category: "requirement_service",
  area: "location",
  city: "location",
  budget: "budget_max",
  minbudget: "budget_min",
  maxbudget: "budget_max",
  source: "lead_source",
  leadsource: "lead_source",
  hours: "hours_needed",
  workhours: "hours_needed",
  urgent: "urgency",
};

const REQUIRED_FIELDS = ["phone"];
const RECOMMENDED_FIELDS = [
  "client_name",
  "requirement_service",
  "budget_max",
  "location",
];

export default function ClientImport() {
  const [step, setStep] = useState<Step>("upload");
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);

  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});

  const [summary, setSummary] = useState<ClientParseSummary | null>(null);
  const [selectedRows, setSelectedRows] = useState<Set<number>>(new Set());
  const [duplicateMode, setDuplicateMode] = useState<DuplicateMode>("update");

  const [result, setResult] = useState<ClientImportResult | null>(null);
  const [showOnlyErrors, setShowOnlyErrors] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParsing(true);
    try {
      const { headers, rows } = await parseRawFile(file);
      if (headers.length === 0 || rows.length === 0) {
        toast({
          title: "Empty file",
          description: "We could not read any rows from the file.",
          variant: "destructive",
        });
        return;
      }
      setCsvHeaders(headers);
      setRawRows(rows);
      setMapping(autoMap(headers, [...CLIENT_IMPORT_COLUMNS], ALIASES));
      setStep("mapping");
    } catch (err: any) {
      toast({ title: "Parse failed", description: err.message, variant: "destructive" });
    } finally {
      setParsing(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const runValidation = async () => {
    setParsing(true);
    try {
      const mapped = applyMapping(rawRows, mapping);
      const s = await validateClientRows(mapped);
      setSummary(s);
      setSelectedRows(
        new Set(s.rows.filter((r) => r.isValid).map((r) => r.rowNumber))
      );
      setStep("preview");
    } catch (err: any) {
      toast({ title: "Validation failed", description: err.message, variant: "destructive" });
    } finally {
      setParsing(false);
    }
  };

  const handleImport = async () => {
    if (!summary) return;
    const rowsToImport = summary.rows.filter(
      (r) => r.isValid && selectedRows.has(r.rowNumber)
    );
    if (rowsToImport.length === 0) {
      toast({
        title: "No rows selected",
        description: "Tick at least one valid row to import.",
        variant: "destructive",
      });
      return;
    }
    setImporting(true);
    try {
      const r = await importValidClientRows(rowsToImport, { duplicateMode });
      setResult(r);
      setStep("done");
      toast({
        title: "Import complete",
        description: `${r.inserted} new, ${r.updated} updated${
          r.skipped ? `, ${r.skipped} skipped` : ""
        }, ${r.requirementsCreated} requirements${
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
    setRawRows([]);
    setCsvHeaders([]);
    setMapping({});
    setSelectedRows(new Set());
  };

  const downloadTemplate = () => {
    const blob = new Blob([buildClientTemplateCSV()], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "client_import_template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const visibleRows = useMemo(
    () => summary?.rows.filter((r) => (showOnlyErrors ? !r.isValid : true)) || [],
    [summary, showOnlyErrors]
  );

  const selectedValidCount = useMemo(
    () =>
      summary?.rows.filter((r) => r.isValid && selectedRows.has(r.rowNumber))
        .length || 0,
    [summary, selectedRows]
  );

  const toggleAll = (checked: boolean) => {
    if (!summary) return;
    if (checked) {
      setSelectedRows(
        new Set(summary.rows.filter((r) => r.isValid).map((r) => r.rowNumber))
      );
    } else {
      setSelectedRows(new Set());
    }
  };

  const toggleRow = (rowNum: number, checked: boolean) => {
    setSelectedRows((prev) => {
      const next = new Set(prev);
      if (checked) next.add(rowNum);
      else next.delete(rowNum);
      return next;
    });
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-foreground">Import Clients</h2>
          <Button variant="outline" size="sm" onClick={downloadTemplate}>
            <Download className="mr-2 h-4 w-4" /> Download template
          </Button>
        </div>

        {/* Stepper */}
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <StepBadge label="1. Upload" active={step === "upload"} done={step !== "upload"} />
          <span>→</span>
          <StepBadge
            label="2. Map columns"
            active={step === "mapping"}
            done={step === "preview" || step === "done"}
          />
          <span>→</span>
          <StepBadge
            label="3. Preview & validate"
            active={step === "preview"}
            done={step === "done"}
          />
          <span>→</span>
          <StepBadge label="4. Done" active={step === "done"} done={false} />
        </div>

        {step === "upload" && (
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Step 1 — Upload your file</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Alert>
                <FileText className="h-4 w-4" />
                <AlertTitle>What you need</AlertTitle>
                <AlertDescription className="text-xs space-y-1">
                  <div>• A CSV or Excel (.xlsx) file with one row per client / requirement.</div>
                  <div>
                    • <b>Phone is the only mandatory column</b> — rows without a
                    valid phone will be blocked.
                  </div>
                  <div>
                    • Client name, service, budget etc. are recommended but not
                    blocking.
                  </div>
                  <div>
                    • Don't worry about column names — the next step lets you
                    map them.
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
                  {parsing ? "Reading file…" : "Click to select CSV or Excel file"}
                </p>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv,text/csv,.xlsx,.xls"
                  className="hidden"
                  onChange={handleFile}
                />
              </div>
            </CardContent>
          </Card>
        )}

        {step === "mapping" && (
          <FieldMappingStep
            csvHeaders={csvHeaders}
            sampleRow={rawRows[0]}
            canonicalFields={[...CLIENT_IMPORT_COLUMNS]}
            fieldLabels={FIELD_LABELS}
            requiredFields={REQUIRED_FIELDS}
            recommendedFields={RECOMMENDED_FIELDS}
            mapping={mapping}
            onChange={setMapping}
            onBack={reset}
            onNext={runValidation}
            rowCount={rawRows.length}
          />
        )}

        {step === "preview" && summary && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-sm">Step 3 — Preview & select rows</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setStep("mapping")}>
                <ArrowLeft className="mr-1 h-4 w-4" /> Back to mapping
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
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

              <DuplicateModeSelect value={duplicateMode} onChange={setDuplicateMode} />

              <div className="max-h-[60vh] overflow-auto rounded-lg border border-border">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-muted z-10">
                    <tr className="border-b border-border">
                      <th className="p-2 w-8">
                        <Checkbox
                          checked={
                            summary.validCount > 0 &&
                            selectedValidCount === summary.validCount
                          }
                          onCheckedChange={(c) => toggleAll(!!c)}
                        />
                      </th>
                      <th className="p-2 text-left">#</th>
                      <th className="p-2 text-left">Status</th>
                      <th className="p-2 text-left">Name</th>
                      <th className="p-2 text-left">Phone</th>
                      <th className="p-2 text-left">Service</th>
                      <th className="p-2 text-left">Budget</th>
                      <th className="p-2 text-left">Location</th>
                      <th className="p-2 text-left">Urgency</th>
                      <th className="p-2 text-left">Issues</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.map((r) => (
                      <ClientPreviewRow
                        key={r.rowNumber}
                        row={r}
                        selected={selectedRows.has(r.rowNumber)}
                        onToggle={(c) => toggleRow(r.rowNumber, c)}
                      />
                    ))}
                    {visibleRows.length === 0 && (
                      <tr>
                        <td colSpan={10} className="p-6 text-center text-muted-foreground">
                          No rows to show.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2">
                <span className="text-xs text-muted-foreground">
                  {selectedValidCount} of {summary.validCount} valid rows selected
                </span>
                <div className="flex items-center gap-2">
                  <Button variant="outline" onClick={reset}>
                    Cancel
                  </Button>
                  <Button
                    onClick={handleImport}
                    disabled={importing || selectedValidCount === 0}
                  >
                    {importing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Import {selectedValidCount} row
                    {selectedValidCount === 1 ? "" : "s"}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {step === "done" && result && (
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Step 4 — Result</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <Badge className="gap-1 bg-green-600 text-white hover:bg-green-600">
                  <CheckCircle2 className="h-3 w-3" /> {result.inserted} new
                </Badge>
                {result.updated > 0 && (
                  <Badge className="gap-1 bg-blue-600 text-white hover:bg-blue-600">
                    <CheckCircle2 className="h-3 w-3" /> {result.updated} updated
                  </Badge>
                )}
                {result.skipped > 0 && (
                  <Badge variant="secondary">
                    {result.skipped} skipped (duplicates)
                  </Badge>
                )}
                <Badge className="gap-1 bg-blue-600 text-white hover:bg-blue-600">
                  <CheckCircle2 className="h-3 w-3" /> {result.requirementsCreated} requirements
                </Badge>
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

function StepBadge({
  label,
  active,
  done,
}: {
  label: string;
  active: boolean;
  done: boolean;
}) {
  return (
    <span
      className={`px-2 py-0.5 rounded-md border text-[11px] ${
        active
          ? "bg-primary text-primary-foreground border-primary"
          : done
          ? "bg-green-600/10 text-green-600 border-green-600/30"
          : "bg-muted/50 text-muted-foreground border-border"
      }`}
    >
      {label}
    </span>
  );
}

function ClientPreviewRow({
  row: r,
  selected,
  onToggle,
}: {
  row: ParsedClientRow;
  selected: boolean;
  onToggle: (checked: boolean) => void;
}) {
  const phoneMissing = !r.data.phone;
  const skillsTotal = Object.values(r.data.skills).reduce(
    (s, v) => s + (v?.length || 0),
    0
  );
  return (
    <tr
      className={`border-b border-border ${
        !r.isValid ? "bg-destructive/5" : selected ? "" : "opacity-60"
      }`}
    >
      <td className="p-2">
        <Checkbox
          checked={selected}
          disabled={!r.isValid}
          onCheckedChange={(c) => onToggle(!!c)}
        />
      </td>
      <td className="p-2 text-muted-foreground">{r.rowNumber}</td>
      <td className="p-2">
        {r.isValid ? (
          <CheckCircle2 className="h-4 w-4 text-green-600" />
        ) : (
          <XCircle className="h-4 w-4 text-destructive" />
        )}
      </td>
      <td className="p-2 font-medium">
        {r.data.client_name || (
          <span className="text-amber-600 text-[11px]">⚠ missing</span>
        )}
      </td>
      <td className="p-2">
        {phoneMissing ? (
          <span className="inline-flex items-center gap-1 rounded bg-destructive/15 px-1.5 py-0.5 text-destructive">
            <Phone className="h-3 w-3" /> required
          </span>
        ) : r.data.phone_original && r.data.phone_original.replace(/\D/g, "") !== r.data.phone ? (
          <span className="inline-flex items-center gap-1">
            <span className="text-muted-foreground line-through opacity-60">{r.data.phone_original}</span>
            <span className="text-muted-foreground">→</span>
            <span className="font-medium text-green-600">{r.data.phone}</span>
          </span>
        ) : (
          r.data.phone
        )}
      </td>
      <td className="p-2">
        {r.data.requirement_service
          ? SERVICE_LABELS[r.data.requirement_service] || r.data.requirement_service
          : "—"}
      </td>
      <td className="p-2">
        {r.data.budget_min ?? "?"}–{r.data.budget_max ?? "?"}
      </td>
      <td className="p-2">{r.data.location || "—"}</td>
      <td className="p-2">{r.data.urgency}</td>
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
}
