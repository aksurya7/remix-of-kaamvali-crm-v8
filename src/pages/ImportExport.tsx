import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { format, startOfDay, endOfDay, subDays, startOfMonth, endOfMonth, startOfYesterday, endOfYesterday } from "date-fns";
import * as XLSX from "xlsx";

import AppLayout from "@/components/layout/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { FileUp, Download, Users, UserPlus, CalendarIcon, Loader2, FileText } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  filterRowByConfig,
  normalizeProfiles,
  seedProfiles,
  type ExportFieldProfile,
} from "@/lib/exportFields";
import ImportHistory from "@/components/admin/ImportHistory";
import ExportJobsHistory from "@/components/admin/ExportJobsHistory";
import { usePermissions } from "@/hooks/usePermissions";
import { Lock } from "lucide-react";

const ASYNC_THRESHOLD = 5000;

type EntityType = "maids" | "clients";
type FormatType = "csv" | "xlsx";
type PresetKey =
  | "today"
  | "yesterday"
  | "last_7"
  | "last_14"
  | "this_month"
  | "last_month"
  | "last_30"
  | "all_time"
  | "custom";

const PRESETS: { key: PresetKey; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "last_7", label: "Last 7 days" },
  { key: "last_14", label: "Last 14 days" },
  { key: "this_month", label: "This month" },
  { key: "last_month", label: "Last month" },
  { key: "last_30", label: "Last 30 days" },
  { key: "all_time", label: "All time" },
  { key: "custom", label: "Custom range" },
];

const ENTITY_LABEL: Record<EntityType, string> = {
  maids: "Maids",
  clients: "Clients",
};

function rangeForPreset(preset: PresetKey): { from?: Date; to?: Date } {
  const now = new Date();
  switch (preset) {
    case "today":
      return { from: startOfDay(now), to: endOfDay(now) };
    case "yesterday":
      return { from: startOfYesterday(), to: endOfYesterday() };
    case "last_7":
      return { from: startOfDay(subDays(now, 6)), to: endOfDay(now) };
    case "last_14":
      return { from: startOfDay(subDays(now, 13)), to: endOfDay(now) };
    case "this_month":
      return { from: startOfMonth(now), to: endOfDay(now) };
    case "last_month": {
      const lastMonth = subDays(startOfMonth(now), 1);
      return { from: startOfMonth(lastMonth), to: endOfMonth(lastMonth) };
    }
    case "last_30":
      return { from: startOfDay(subDays(now, 29)), to: endOfDay(now) };
    case "all_time":
      return { from: undefined, to: undefined };
    default:
      return { from: undefined, to: undefined };
  }
}

function flattenRow(row: Record<string, any>): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(row)) {
    if (v === null || v === undefined) {
      out[k] = "";
    } else if (Array.isArray(v)) {
      out[k] = v.join(", ");
    } else if (typeof v === "object") {
      out[k] = JSON.stringify(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

function neutralizeFormula(v: any) {
  return typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? "'" + v : v;
}

function downloadCSV(rows: Record<string, any>[], filename: string) {
  const safe = rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, neutralizeFormula(v)])));
  const ws = XLSX.utils.json_to_sheet(safe);
  const csv = XLSX.utils.sheet_to_csv(ws);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function downloadXLSX(rows: Record<string, any>[], filename: string, sheetName: string) {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, filename);
}

export default function ImportExport() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const perms = usePermissions();

  // Export state
  const [entity, setEntity] = useState<EntityType>("maids");
  const [preset, setPreset] = useState<PresetKey>("last_7");
  const initial = rangeForPreset("last_7");
  const [from, setFrom] = useState<Date | undefined>(initial.from);
  const [to, setTo] = useState<Date | undefined>(initial.to);
  const [fmt, setFmt] = useState<FormatType>("csv");
  const [includeRequirements, setIncludeRequirements] = useState(false);
  const [loading, setLoading] = useState(false);
  const [profiles, setProfiles] = useState<ExportFieldProfile[]>(seedProfiles());
  const [profileId, setProfileId] = useState<string>("");
  const [historyKey, setHistoryKey] = useState(0);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("company_settings")
        .select("export_field_profiles, export_field_config")
        .limit(1)
        .maybeSingle();
      const list = normalizeProfiles(data?.export_field_profiles, data?.export_field_config);
      setProfiles(list);
      setProfileId(list[0]?.id ?? "");
    })();
  }, []);

  // Profiles allowed for the current role
  const visibleProfiles = useMemo(
    () => profiles.filter((p) => perms.canUseProfile(p.id)),
    [profiles, perms],
  );

  // If selected profile becomes unavailable, fall back to first allowed
  useEffect(() => {
    if (!profileId) return;
    if (!visibleProfiles.find((p) => p.id === profileId)) {
      setProfileId(visibleProfiles[0]?.id ?? "");
    }
  }, [visibleProfiles, profileId]);

  const activeConfig = useMemo(
    () => profiles.find((p) => p.id === profileId)?.config ?? profiles[0]?.config ?? {},
    [profiles, profileId],
  );
  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === profileId),
    [profiles, profileId],
  );

  const dateLabel = useMemo(() => {
    if (!from && !to) return "All time";
    if (from && to) return `${format(from, "dd MMM yyyy")} → ${format(to, "dd MMM yyyy")}`;
    return "Pick dates";
  }, [from, to]);

  const handlePreset = (key: PresetKey) => {
    setPreset(key);
    if (key !== "custom") {
      const r = rangeForPreset(key);
      setFrom(r.from);
      setTo(r.to);
    }
  };

  const handleExport = async () => {
    setLoading(true);
    try {
      let rows: Record<string, any>[] = [];
      let baseName: string = entity;

      // Map raw DB rows -> business-friendly columns with clean names + ordering.
      const shapeClient = (c: any) => ({
        Name: c.client_name ?? "",
        Phone: c.phone ?? "",
        Location: c.location ?? "",
        "Lead Source": c.lead_source ?? "",
        Status: c.status ?? "",
        "Pipeline Stage": c.pipeline_stage ?? "",
        "Payment Screenshot URL": c.payment_screenshot_url ?? "",
        "Contract Document URL": c.contract_document_url ?? "",
        "Created At": c.created_at ?? "",
      });

      const shapeRequirement = (r: any) => ({
        "Service Needed": r.service_type ?? "",
        "Budget Min": r.budget_min ?? "",
        "Budget Max": r.budget_max ?? "",
        "Work Type": r.work_type ?? "",
        "Hours Needed": r.hours_needed ?? "",
        Urgency: r.urgency ?? "",
        "Requirement Status": r.status ?? "",
        "Pipeline Stage": r.pipeline_stage ?? "",
        "Requirement Created At": r.created_at ?? "",
      });

      // Convert snake_case / camelCase to "Title Case" labels
      const prettyLabel = (s: string) =>
        String(s)
          .replace(/[_-]+/g, " ")
          .replace(/([a-z])([A-Z])/g, "$1 $2")
          .replace(/\s+/g, " ")
          .trim()
          .replace(/\b\w/g, (c) => c.toUpperCase());

      // Format skills JSONB as "Group: item1, item2 | Group2: ..."
      const formatSkills = (skills: any): string => {
        if (!skills || typeof skills !== "object") return "";
        const parts: string[] = [];
        for (const [group, val] of Object.entries(skills)) {
          const groupLabel = prettyLabel(group);
          let items: string[] = [];
          if (Array.isArray(val)) {
            items = val.map((v) => prettyLabel(String(v)));
          } else if (val && typeof val === "object") {
            // nested object: collect truthy keys or arrays
            for (const [k, v] of Object.entries(val as Record<string, any>)) {
              if (Array.isArray(v) && v.length) {
                items.push(`${prettyLabel(k)} (${v.map(String).map(prettyLabel).join(", ")})`);
              } else if (v === true) {
                items.push(prettyLabel(k));
              } else if (typeof v === "string" && v.trim()) {
                items.push(`${prettyLabel(k)}: ${v}`);
              } else if (typeof v === "number") {
                items.push(`${prettyLabel(k)}: ${v}`);
              }
            }
          } else if (typeof val === "string" && val.trim()) {
            items = [val];
          }
          if (items.length) parts.push(`${groupLabel}: ${items.join(", ")}`);
        }
        return parts.join(" | ");
      };

      const formatAvailability = (m: any): string => {
        if (m.available_now) return "Available Now";
        if (m.available_from) return `From ${m.available_from}`;
        if (m.already_working) return "Currently Working";
        return "";
      };

      const formatSalary = (m: any): string => {
        const min = m.salary_min;
        const max = m.salary_max;
        if (min && max) return `₹${min} - ₹${max}`;
        if (min) return `₹${min}+`;
        if (max) return `Up to ₹${max}`;
        if (m.salary_expectation) return `₹${m.salary_expectation}`;
        return "";
      };

      const shapeMaid = (m: any) => {
        const docs = Array.isArray(m.documents) ? m.documents : [];
        const docUrls = docs
          .map((d: any) => (typeof d === "string" ? d : d?.url))
          .filter(Boolean)
          .join(" | ");
        const isCouple = m.worker_type === "couple" || !!m.partner_name;
        const workTypeLabel = prettyLabel(m.work_type ?? "");

        const base: Record<string, any> = {
          Name: m.name ?? "",
          Phone: m.phone ?? "",
          Location: m.work_area ?? m.address_area ?? m.address_city ?? "",
          Services: Array.isArray(m.services)
            ? m.services.map((s: string) => prettyLabel(s)).join(", ")
            : "",
          Experience: m.experience_years ? `${m.experience_years} years` : "",
          Salary: formatSalary(m),
          "Work Type": workTypeLabel,
          Availability: formatAvailability(m),
          Languages: Array.isArray(m.languages) ? m.languages.join(", ") : "",
          Skills: formatSkills(m.skills),
          Status: prettyLabel(m.status ?? ""),
          "Photo URL": m.photo_url ?? "",
          Documents: docUrls,
          "Created At": m.created_at ?? "",
        };

        if (isCouple) {
          return {
            "Worker Type": "Couple",
            "Primary Name": m.name ?? "",
            "Partner Name": m.partner_name ?? "",
            Phone: m.phone ?? "",
            "Partner Phone": m.partner_phone ?? "",
            Location: m.work_area ?? m.address_area ?? m.address_city ?? "",
            Services: Array.isArray(m.services)
              ? m.services.map((s: string) => prettyLabel(s)).join(", ")
              : "",
            "Primary Experience": m.experience_years ? `${m.experience_years} years` : "",
            "Partner Experience": m.partner_experience_years
              ? `${m.partner_experience_years} years`
              : "",
            Salary: formatSalary(m),
            "Work Type": workTypeLabel,
            Availability: formatAvailability(m),
            "Primary Skills": formatSkills(m.skills),
            "Partner Skills": formatSkills(m.partner_skills_detailed),
            Languages: Array.isArray(m.languages) ? m.languages.join(", ") : "",
            Status: prettyLabel(m.status ?? ""),
            "Photo URL": m.photo_url ?? "",
            Documents: docUrls,
            "Created At": m.created_at ?? "",
          };
        }

        return base;
      };

      if (entity === "maids") {
        let q = supabase.from("maids").select("*").order("created_at", { ascending: false });
        if (from) q = q.gte("created_at", from.toISOString());
        if (to) q = q.lte("created_at", to.toISOString());
        const { data, error } = await q;
        if (error) throw error;
        rows = (data || []).map((m: any) =>
          filterRowByConfig(flattenRow(shapeMaid(m)), activeConfig, "maids"),
        );
      } else if (entity === "clients" && !includeRequirements) {
        let q = supabase.from("clients").select("*").order("created_at", { ascending: false });
        if (from) q = q.gte("created_at", from.toISOString());
        if (to) q = q.lte("created_at", to.toISOString());
        const { data, error } = await q;
        if (error) throw error;
        rows = (data || []).map((c: any) =>
          filterRowByConfig(flattenRow(shapeClient(c)), activeConfig, "clients"),
        );
      } else {
        // clients + requirements: 1 row per requirement, sorted latest first
        let q = supabase
          .from("client_requirements")
          .select("*, client:clients(*)")
          .order("created_at", { ascending: false });
        if (from) q = q.gte("created_at", from.toISOString());
        if (to) q = q.lte("created_at", to.toISOString());
        const { data, error } = await q;
        if (error) throw error;
        rows = (data || []).map((r: any) => {
          const { client, ...req } = r;
          const clientPart = filterRowByConfig(flattenRow(shapeClient(client || {})), activeConfig, "clients");
          const reqPart = filterRowByConfig(flattenRow(shapeRequirement(req)), activeConfig, "requirements");
          return { ...clientPart, ...reqPart };
        });
        baseName = "clients_with_requirements";
      }

      if (rows.length === 0) {
        toast({
          title: "No records found",
          description: "No records found for selected date range.",
        });
        return;
      }

      const stamp = format(new Date(), "yyyy-MM-dd");
      const base = `${baseName}_${stamp}`;
      const sheetName = entity === "clients" && includeRequirements ? "Clients+Requirements" : ENTITY_LABEL[entity];

      // Auto-switch to async background job for large exports
      if (rows.length > ASYNC_THRESHOLD) {
        const jobEntity = entity === "clients" && includeRequirements ? "requirements" : entity;
        const filename = `${base}.csv`;
        const { data: job, error: jobErr } = await supabase
          .from("export_jobs")
          .insert({
            entity: jobEntity,
            profile_id: activeProfile?.id ?? null,
            profile_name: activeProfile?.name ?? null,
            row_count: rows.length,
            status: "processing",
          })
          .select("id")
          .single();
        if (jobErr) throw jobErr;

        // Fire-and-forget background processing
        supabase.functions
          .invoke("process-export", {
            body: { job_id: job.id, entity: jobEntity, rows, filename },
          })
          .catch(() => {});

        setHistoryKey((k) => k + 1);
        toast({
          title: "Large export queued",
          description: `${rows.length.toLocaleString()} rows — processing in background. Download will appear in Export History.`,
        });
        return;
      }

      if (fmt === "csv") {
        downloadCSV(rows, `${base}.csv`);
      } else {
        downloadXLSX(rows, `${base}.xlsx`, sheetName);
      }
      toast({
        title: "Export ready",
        description: `${rows.length} row${rows.length === 1 ? "" : "s"} exported.`,
      });
    } catch (e: any) {
      toast({
        title: "Export failed",
        description: e?.message || "Unknown error",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-5xl space-y-4">
        <div>
          <h2 className="text-xl font-bold text-foreground">Data Management</h2>
          <p className="text-xs text-muted-foreground">Import data into the system or export existing data.</p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {/* Import */}
          <Card className={!perms.can_import ? "opacity-60" : ""}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <FileUp className="h-4 w-4 text-primary" /> Import Data
                {!perms.can_import && <Lock className="ml-auto h-3.5 w-3.5 text-muted-foreground" />}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {perms.can_import ? (
                <>
                  <p className="text-xs text-muted-foreground">Bulk-create records from a validated CSV file.</p>
                  <Button variant="outline" className="w-full justify-start" onClick={() => navigate("/import/maids")}>
                    <UserPlus className="mr-2 h-4 w-4" /> Import Maids
                  </Button>
                  <Button variant="outline" className="w-full justify-start" onClick={() => navigate("/import/clients")}>
                    <Users className="mr-2 h-4 w-4" /> Import Clients
                  </Button>
                </>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Your role does not have import access. Ask an admin to enable it under
                  Admin Settings → Role Permissions.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Export */}
          <Card className={!perms.can_export ? "opacity-60" : ""}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <Download className="h-4 w-4 text-primary" /> Export Data
                {!perms.can_export && <Lock className="ml-auto h-3.5 w-3.5 text-muted-foreground" />}
              </CardTitle>
            </CardHeader>
            {!perms.can_export ? (
              <CardContent>
                <p className="text-xs text-muted-foreground">
                  Your role does not have export access. Ask an admin to enable it under
                  Admin Settings → Role Permissions.
                </p>
              </CardContent>
            ) : (
            <CardContent className="space-y-3">
              {/* Profile */}
              <div className="space-y-1">
                <Label className="text-xs">Export profile</Label>
                <Select value={profileId} onValueChange={setProfileId}>
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder={visibleProfiles.length ? "Select profile" : "No profiles available"} />
                  </SelectTrigger>
                  <SelectContent>
                    {visibleProfiles.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="px-1 text-[11px] text-muted-foreground">
                  Manage profiles in Admin Settings → Export Fields.
                </p>
              </div>

              {/* Entity */}
              <div className="space-y-1">
                <Label className="text-xs">Entity</Label>
                <Select value={entity} onValueChange={(v) => setEntity(v as EntityType)}>
                  <SelectTrigger className="h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="maids">Maids</SelectItem>
                    <SelectItem value="clients">Clients</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {entity === "clients" && (
                <div className="space-y-1">
                  <label className="flex items-center gap-2 rounded-md border border-border bg-muted/30 px-2.5 py-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeRequirements}
                      onChange={(e) => setIncludeRequirements(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-border accent-primary"
                    />
                    <span className="text-foreground">Include Requirements Data</span>
                  </label>
                  {includeRequirements && (
                    <p className="px-1 text-[11px] text-muted-foreground">
                      Each row = 1 requirement (same client may appear multiple times).
                    </p>
                  )}
                </div>
              )}

              {/* Preset */}
              <div className="space-y-1">
                <Label className="text-xs">Date range preset</Label>
                <Select value={preset} onValueChange={(v) => handlePreset(v as PresetKey)}>
                  <SelectTrigger className="h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRESETS.map((p) => (
                      <SelectItem key={p.key} value={p.key}>{p.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Custom range */}
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs">From</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={cn("h-9 w-full justify-start text-left font-normal text-xs", !from && "text-muted-foreground")}
                      >
                        <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                        {from ? format(from, "dd MMM yyyy") : "Start date"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={from}
                        onSelect={(d) => { setFrom(d ? startOfDay(d) : undefined); setPreset("custom"); }}
                        initialFocus
                        className={cn("p-3 pointer-events-auto")}
                      />
                    </PopoverContent>
                  </Popover>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">To</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={cn("h-9 w-full justify-start text-left font-normal text-xs", !to && "text-muted-foreground")}
                      >
                        <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                        {to ? format(to, "dd MMM yyyy") : "End date"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={to}
                        onSelect={(d) => { setTo(d ? endOfDay(d) : undefined); setPreset("custom"); }}
                        initialFocus
                        className={cn("p-3 pointer-events-auto")}
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>

              <div className="rounded-md border border-border bg-muted/40 px-2.5 py-1.5 text-[11px] text-muted-foreground">
                Range: <span className="text-foreground">{dateLabel}</span>
              </div>

              {/* Format */}
              <div className="space-y-1">
                <Label className="text-xs">Format</Label>
                <Select value={fmt} onValueChange={(v) => setFmt(v as FormatType)}>
                  <SelectTrigger className="h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="csv">CSV</SelectItem>
                    <SelectItem value="xlsx">Excel (XLSX)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Button onClick={handleExport} disabled={loading || !profileId} className="w-full">
                {loading ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Preparing…</>
                ) : (
                  <><FileText className="mr-2 h-4 w-4" /> Download File</>
                )}
              </Button>
              <p className="px-1 text-[11px] text-muted-foreground">
                Exports over {ASYNC_THRESHOLD.toLocaleString()} rows queue automatically — track them below.
              </p>
            </CardContent>
            )}
          </Card>
        </div>

        <ExportJobsHistory refreshKey={historyKey} />
        <ImportHistory />
      </div>
    </AppLayout>
  );
}
