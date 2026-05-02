import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ArrowLeft, ArrowRight, AlertTriangle, CheckCircle2 } from "lucide-react";

export interface FieldMappingStepProps {
  csvHeaders: string[];
  sampleRow?: Record<string, string>;
  canonicalFields: string[];
  fieldLabels?: Record<string, string>;
  requiredFields: string[]; // canonical names that MUST be mapped
  recommendedFields?: string[]; // canonical names that SHOULD be mapped
  mapping: Record<string, string>; // csvHeader -> canonical | "__ignore__"
  onChange: (m: Record<string, string>) => void;
  onBack: () => void;
  onNext: () => void;
  rowCount: number;
}

const IGNORE = "__ignore__";

export default function FieldMappingStep({
  csvHeaders,
  sampleRow,
  canonicalFields,
  fieldLabels = {},
  requiredFields,
  recommendedFields = [],
  mapping,
  onChange,
  onBack,
  onNext,
  rowCount,
}: FieldMappingStepProps) {
  const labelOf = (f: string) => fieldLabels[f] || f.replace(/_/g, " ");

  const usedTargets = useMemo(() => {
    const s = new Set<string>();
    Object.values(mapping).forEach((v) => v && v !== IGNORE && s.add(v));
    return s;
  }, [mapping]);

  const missingRequired = requiredFields.filter((f) => !usedTargets.has(f));
  const missingRecommended = recommendedFields.filter((f) => !usedTargets.has(f));
  const canProceed = missingRequired.length === 0;

  const setMap = (header: string, target: string) => {
    onChange({ ...mapping, [header]: target });
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-sm">Step 2 — Map columns</CardTitle>
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="mr-1 h-4 w-4" /> Re-upload
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">{csvHeaders.length} columns in file</Badge>
          <Badge variant="outline">{rowCount} rows</Badge>
          <Badge className="bg-green-600 text-white hover:bg-green-600 gap-1">
            <CheckCircle2 className="h-3 w-3" /> {usedTargets.size} mapped
          </Badge>
          {missingRequired.length > 0 && (
            <Badge variant="destructive" className="gap-1">
              <AlertTriangle className="h-3 w-3" />
              {missingRequired.length} required missing
            </Badge>
          )}
          {missingRequired.length === 0 && missingRecommended.length > 0 && (
            <Badge variant="secondary" className="gap-1">
              <AlertTriangle className="h-3 w-3" />
              {missingRecommended.length} recommended missing
            </Badge>
          )}
        </div>

        {missingRequired.length > 0 && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Required fields not mapped</AlertTitle>
            <AlertDescription>
              Please map a CSV column to:{" "}
              <b>{missingRequired.map(labelOf).join(", ")}</b>
            </AlertDescription>
          </Alert>
        )}
        {missingRequired.length === 0 && missingRecommended.length > 0 && (
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Recommended fields not mapped</AlertTitle>
            <AlertDescription>
              You can still continue, but mapping these gives better data:{" "}
              <b>{missingRecommended.map(labelOf).join(", ")}</b>
            </AlertDescription>
          </Alert>
        )}

        <div className="rounded-lg border border-border overflow-hidden">
          <table className="w-full text-xs">
            <thead className="bg-muted">
              <tr className="border-b border-border">
                <th className="p-2 text-left">CSV column</th>
                <th className="p-2 text-left">Sample value</th>
                <th className="p-2 text-left">Maps to system field</th>
              </tr>
            </thead>
            <tbody>
              {csvHeaders.map((h) => {
                const target = mapping[h] || IGNORE;
                const isMapped = target && target !== IGNORE;
                const sample = sampleRow?.[h] || "";
                return (
                  <tr key={h} className="border-b border-border">
                    <td className="p-2 font-medium">{h}</td>
                    <td className="p-2 max-w-[200px] truncate text-muted-foreground">
                      {sample || <span className="italic">empty</span>}
                    </td>
                    <td className="p-2">
                      <Select value={target} onValueChange={(v) => setMap(h, v)}>
                        <SelectTrigger
                          className={`h-8 w-[260px] ${
                            isMapped
                              ? "border-green-600/40"
                              : "border-amber-600/40 text-muted-foreground"
                          }`}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="max-h-[300px]">
                          <SelectItem value={IGNORE}>— Ignore this column —</SelectItem>
                          {canonicalFields.map((f) => {
                            const taken = usedTargets.has(f) && target !== f;
                            return (
                              <SelectItem
                                key={f}
                                value={f}
                                disabled={taken}
                              >
                                {labelOf(f)}
                                {requiredFields.includes(f) && (
                                  <span className="text-destructive ml-1">*</span>
                                )}
                                {taken && " (already mapped)"}
                              </SelectItem>
                            );
                          })}
                        </SelectContent>
                      </Select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between pt-2 text-xs text-muted-foreground">
          <span>
            <span className="text-destructive">*</span> required field
          </span>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={onBack}>
              Back
            </Button>
            <Button onClick={onNext} disabled={!canProceed}>
              Continue to preview <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
