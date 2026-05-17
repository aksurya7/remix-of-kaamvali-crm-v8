// Phase C.2.1 — MaidList: fully canonical architecture
// Stack: maidsRegistry → useEntityList → FilterBar → DataTable
// No bespoke filter mapping, no local pagination logic, no legacy FilterConditionBuilder.
import { useState, useEffect, useMemo } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import AppLayout from "@/components/layout/AppLayout";
import { MaidProfile } from "@/types/maid";
import { useServiceCategories } from "@/hooks/useServiceCategories";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Phone, Download, FileText, X, MessageCircle, CheckSquare, Trash2,
  UserPlus, FileUp,
} from "lucide-react";
import { useUserRole } from "@/hooks/useUserRole";
import { exportMaidsToExcel } from "@/lib/exportUtils";
import { generateMaidPDF, DEFAULT_TEMPLATE, ProfileTemplate } from "@/lib/pdfProfile";
import { logActivity } from "@/lib/activityLogger";
import { supabase } from "@/integrations/supabase/client";
import ProfileCompletionBar from "@/components/ProfileCompletionBar";
import { getMaidCompletion } from "@/lib/profileCompletion";
import WhatsAppMessageDialog from "@/components/WhatsAppMessageDialog";
import BulkCampaignDialog from "@/components/BulkCampaignDialog";
import DeleteConfirmDialog from "@/components/DeleteConfirmDialog";
import { useToast } from "@/hooks/use-toast";
import ServiceQuickFilter from "@/components/shared/ServiceQuickFilter";
import { FilterFieldConfig } from "@/components/shared/FilterBar";
import OperationalToolbar, {
  projectOperationalFilters,
  QuickFilterDef,
  SortOption,
} from "@/components/shared/OperationalToolbar";
import DataTable from "@/components/shared/DataTable";
import { useEntityList } from "@/hooks/useEntityList";
import { maidsRegistry } from "@/lib/filters/registries/maidsRegistry";
import { useColumnPrefs, ColumnDef } from "@/hooks/useColumnPrefs";
import type { SavedView } from "@/hooks/useSavedViews";
import type { AppliedFilter } from "@/lib/filters/types";

const PAGE_SIZE = 50;

// Registry-bound filter UI configuration.
// Every key MUST exist in maidsRegistry.fields — FilterBar validates this.
const MAID_FILTER_CONFIGS: FilterFieldConfig[] = [
  { key: "work_area",    icon: "📍", control: { kind: "smart-select", fieldName: "location" } },
  { key: "work_type",    icon: "⏰", control: { kind: "multi-badge", options: [
      { value: "full_time", label: "Full Time" },
      { value: "part_time", label: "Part Time" },
      { value: "live_in",   label: "Live In" },
    ]}},
  { key: "salary_expectation", label: "Salary Range", icon: "₹", control: { kind: "range" } },
  { key: "experience_years",   label: "Min Experience", icon: "📊", control: { kind: "range" } },
  { key: "status",       icon: "🔘", control: { kind: "select", options: [
      { value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }, { value: "on_hold", label: "On Hold" },
    ]}},
  { key: "is_blacklisted", label: "Blacklisted", icon: "🚫", control: { kind: "boolean-yesno" }},
  { key: "gender",       icon: "👤", control: { kind: "select", options: [
      { value: "female", label: "Female" }, { value: "male", label: "Male" },
    ]}},
  { key: "worker_type",  icon: "👫", control: { kind: "select", options: [
      { value: "single_female", label: "Single Female" },
      { value: "single_male",   label: "Single Male" },
      { value: "couple",        label: "Couple" },
    ]}},
  { key: "couple_skill", label: "Couple Has Skill", icon: "🛠️", control: { kind: "select", options: [
      { value: "driver", label: "Driver" }, { value: "cook", label: "Cook" },
      { value: "gardening", label: "Gardening" }, { value: "watchman", label: "Watchman" },
      { value: "cleaning", label: "Cleaning" }, { value: "caretaker", label: "Caretaker" },
    ]}},
  { key: "couple_live_in", label: "Couple Live-in", icon: "🏠", control: { kind: "boolean-yesno" }},
  { key: "work_hours", label: "Work Hours", icon: "🕐", control: { kind: "select", options: [
      { value: "8", label: "8 Hours" }, { value: "10", label: "10 Hours" },
      { value: "12", label: "12 Hours" }, { value: "24", label: "24 Hours" },
    ]}},
  { key: "religion",     icon: "🙏", control: { kind: "smart-select", fieldName: "religion" } },
  { key: "age",          label: "Age Range", icon: "🎂", control: { kind: "range" } },
];

// Quick filter pills — always-visible operational shortcuts.
const MAID_QUICK_FILTERS: QuickFilterDef[] = [
  { key: "status", label: "Status", icon: "🔘", mode: "single", options: [
    { value: "active",   label: "Active",   tone: "success" },
    { value: "inactive", label: "Inactive", tone: "info" },
    { value: "on_hold",  label: "On Hold",  tone: "warn" },
  ]},
  { key: "work_type", label: "Type", icon: "⏰", mode: "multi", options: [
    { value: "full_time", label: "Full Time" },
    { value: "part_time", label: "Part Time" },
    { value: "live_in",   label: "Live In" },
  ]},
  { key: "worker_type", label: "Worker", icon: "👤", mode: "single", options: [
    { value: "single_female", label: "Female" },
    { value: "single_male",   label: "Male" },
    { value: "couple",        label: "Couple" },
  ]},
];

const MAID_SORT_OPTIONS: SortOption[] = [
  { label: "Newest first",       column: "created_at",         ascending: false },
  { label: "Oldest first",       column: "created_at",         ascending: true  },
  { label: "Name A→Z",           column: "name",               ascending: true  },
  { label: "Name Z→A",           column: "name",               ascending: false },
  { label: "Salary: low → high", column: "salary_expectation", ascending: true  },
  { label: "Salary: high → low", column: "salary_expectation", ascending: false },
  { label: "Experience: high",   column: "experience_years",   ascending: false },
];

// Optional row-level "columns" (sections of the maid card).
const MAID_COLUMN_DEFS: ColumnDef[] = [
  { id: "services",   label: "Services",   icon: "🔧" },
  { id: "couple",     label: "Couple split", icon: "👫" },
  { id: "completion", label: "Profile completion", icon: "📊" },
  { id: "salary",     label: "Salary & experience", icon: "₹" },
  { id: "actions",    label: "Quick actions", icon: "⚡" },
];

// Client-side post-filter for clientOnly registry fields (couple_*).
function applyClientOnlyFilters(rows: MaidProfile[], filters: AppliedFilter[]): MaidProfile[] {
  const cskFilter = filters.find((f) => f.field === "couple_skill");
  const cliFilter = filters.find((f) => f.field === "couple_live_in");
  if (!cskFilter && !cliFilter) return rows;
  const csk = (cskFilter?.value as string) || "";
  const cli = cliFilter?.value === true;
  return rows.filter((m: any) => {
    let ok = true;
    if (csk) {
      const all = [
        ...Object.values(m.skills || {}).flat(),
        ...Object.values(m.partner_skills_detailed || {}).flat(),
        ...(m.partner_skills || []),
      ].map((s: any) => String(s).toLowerCase());
      ok = ok && m.worker_type === "couple" && all.some((s) => s.includes(csk));
    }
    if (cli) ok = ok && m.worker_type === "couple" && m.both_live_in;
    return ok;
  });
}

export default function MaidList() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 250);
  const [rawFilters, setRawFilters] = useState<AppliedFilter[]>([]);
  const [filterServices, setFilterServices] = useState<string[]>([]);
  const [page, setPage] = useState(0);

  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [waDialog, setWaDialog] = useState<{ maid: MaidProfile } | null>(null);
  const [showCampaign, setShowCampaign] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [bulkDeleteLimit, setBulkDeleteLimit] = useState(10);
  const [sort, setSort] = useState<SortOption | null>(MAID_SORT_OPTIONS[0]);
  const { toast } = useToast();
  const { labelMap, iconMap } = useServiceCategories();
  const { visible: visibleCols, toggle: toggleCol } = useColumnPrefs("maids", MAID_COLUMN_DEFS);

  // URL prefill from dashboard tile (?filter=service&value=cook)
  useEffect(() => {
    const k = searchParams.get("filter");
    const v = searchParams.get("value");
    if (k === "service" && v) setFilterServices([v]);
  }, [searchParams]);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("company_settings").select("bulk_delete_limit").limit(1).maybeSingle();
      if (data && (data as any).bulk_delete_limit) setBulkDeleteLimit((data as any).bulk_delete_limit);
    })();
  }, []);

  // Project raw FilterBar filters → server-ready filters (drops empties, coerces values).
  // Then merge service quick filter (kept separate for richer chip UI).
  const appliedFilters = useMemo<AppliedFilter[]>(() => {
    const projected = projectOperationalFilters(MAID_FILTER_CONFIGS, rawFilters);
    if (filterServices.length) {
      projected.push({ field: "services", op: "contains", value: filterServices });
    }
    return projected;
  }, [rawFilters, filterServices]);

  // Reset page when filters/search change
  useEffect(() => { setPage(0); }, [appliedFilters, debouncedSearch]);

  const list = useEntityList<MaidProfile>(maidsRegistry, {
    filters: appliedFilters,
    search: debouncedSearch,
    sort: sort ? { column: sort.column, ascending: sort.ascending } : undefined,
    page,
    pageSize: PAGE_SIZE,
  });

  const rows = useMemo(
    () => applyClientOnlyFilters(list.data, appliedFilters),
    [list.data, appliedFilters],
  );

  // Selection helpers
  const toggleSelect = (id: string) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  const selectAllOnPage = () => setSelectedIds(new Set(rows.map((r) => r.id)));
  const clearSelection = () => setSelectedIds(new Set());
  const exitSelectionMode = () => { setSelectionMode(false); clearSelection(); };

  // Mutations
  const softDeleteMaid = async (id: string, name: string) => {
    await supabase.from("maids").update({ deleted_at: new Date().toISOString() } as any).eq("id", id);
    logActivity("record_deleted", `Soft-deleted maid "${name}"`, "maid", id);
    toast({ title: `${name} moved to trash` });
    list.refetch();
  };
  const bulkSoftDelete = async () => {
    if (selectedIds.size > bulkDeleteLimit) {
      toast({ title: "Limit Exceeded", description: `You can only delete ${bulkDeleteLimit} records at a time.`, variant: "destructive" });
      return;
    }
    for (const id of selectedIds) {
      await supabase.from("maids").update({ deleted_at: new Date().toISOString() } as any).eq("id", id);
    }
    logActivity("bulk_deleted", `Bulk soft-deleted ${selectedIds.size} maids`, "maid");
    toast({ title: `${selectedIds.size} maids moved to trash` });
    exitSelectionMode();
    list.refetch();
  };

  const clearAllFilters = () => {
    setRawFilters([]);
    setFilterServices([]);
    setSearch("");
    setSearchParams({});
  };

  const hasActiveFilters = filterServices.length > 0 || rawFilters.length > 0 || !!search;

  const getTemplate = (): ProfileTemplate => {
    const saved = localStorage.getItem("profile_template");
    return saved ? JSON.parse(saved) : DEFAULT_TEMPLATE;
  };

  return (
    <AppLayout>
      {/* Header */}
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-xl font-bold text-foreground">Maid Directory</h2>
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/register">
            <Button size="sm"><UserPlus className="mr-1 h-3 w-3" /> Add Maid</Button>
          </Link>
          <ImportCsvButton />
          <Button variant="outline" size="sm" onClick={() => { exportMaidsToExcel(rows); logActivity("data_exported", `Exported ${rows.length} maids`); }}>
            <Download className="mr-1 h-3 w-3" /> Export Excel
          </Button>
          {!selectionMode ? (
            <Button variant="outline" size="sm" onClick={() => setSelectionMode(true)}>
              <CheckSquare className="mr-1 h-3 w-3" /> Select
            </Button>
          ) : (
            <Button variant="outline" size="sm" onClick={exitSelectionMode}>
              <X className="mr-1 h-3 w-3" /> Cancel
            </Button>
          )}
        </div>
      </div>

      {/* Operational Toolbar */}
      <div className="sticky top-0 z-20 -mx-1 mb-3 bg-background/95 px-1 pb-2 pt-1 backdrop-blur supports-[backdrop-filter]:bg-background/70">
        <OperationalToolbar
          registry={maidsRegistry}
          configs={MAID_FILTER_CONFIGS}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search by name, phone, or area..."
          filters={rawFilters}
          onFiltersChange={setRawFilters}
          quickFilters={MAID_QUICK_FILTERS}
          extraQuick={<ServiceQuickFilter selected={filterServices} onChange={setFilterServices} />}
          extraChips={filterServices.map((s) => (
            <Badge key={s} variant="default" className="h-7 gap-1 rounded-md px-2 text-[11px]">
              {iconMap[s]} {labelMap[s]}
              <X className="ml-0.5 h-3 w-3 cursor-pointer" onClick={() => setFilterServices((p) => p.filter((x) => x !== s))} />
            </Badge>
          ))}
          hasExtraActive={filterServices.length > 0}
          onClearAll={clearAllFilters}
          viewsEntity="maids"
          viewsExtra={filterServices}
          onApplyView={(v: SavedView) => {
            setSearch(v.search);
            setRawFilters(v.filters);
            setFilterServices(Array.isArray(v.extra) ? v.extra : []);
          }}
          columnDefs={MAID_COLUMN_DEFS}
          visibleColumns={visibleCols}
          onToggleColumn={toggleCol}
          sortOptions={MAID_SORT_OPTIONS}
          currentSort={sort ? { column: sort.column, ascending: sort.ascending } : null}
          onSortChange={setSort}
        />
      </div>

      {/* Table */}
      <DataTable<MaidProfile>
        rows={rows}
        getRowId={(m) => m.id}
        page={page}
        pageCount={list.pageCount}
        pageSize={PAGE_SIZE}
        total={list.total}
        onPageChange={setPage}
        isLoading={list.isLoading}
        isFetching={list.isFetching}
        selectionMode={selectionMode}
        selectedIds={selectedIds}
        onToggleSelect={toggleSelect}
        onSelectAllOnPage={selectAllOnPage}
        onClearSelection={clearSelection}
        countLabel={({ total, shown, page, pageCount }) =>
          `${total.toLocaleString()} maids · showing ${shown} on page ${page + 1} of ${pageCount}`
        }
        toolbar={
          selectionMode && selectedIds.size > 0 ? (
            <>
              <Button size="sm" className="bg-success hover:bg-success/90 text-success-foreground" onClick={() => setShowCampaign(true)}>
                <MessageCircle className="mr-1 h-3 w-3" /> WhatsApp ({selectedIds.size})
              </Button>
              <Button size="sm" variant="destructive" onClick={bulkSoftDelete}>
                <Trash2 className="mr-1 h-3 w-3" /> Delete ({selectedIds.size})
              </Button>
            </>
          ) : null
        }
        emptyState={
          <>
            <p className="text-muted-foreground">No maids found matching your filters.</p>
            {hasActiveFilters
              ? <Button variant="outline" className="mt-3" onClick={clearAllFilters}>Clear Filters</Button>
              : <Link to="/register"><Button className="mt-3">Register First Maid</Button></Link>}
          </>
        }
        renderRow={(maid, ctx) => {
          const completion = getMaidCompletion(maid);
          const isCouple = (maid as any).worker_type === "couple";
          const partnerName = (maid as any).partner_name as string | undefined;
          const cardName = isCouple && partnerName ? `${maid.name} + ${partnerName}` : maid.name;
          const aSkills: string[] = Object.values((maid as any).skills || {}).flat() as string[];
          const bSkills: string[] = isCouple
            ? [...(Object.values((maid as any).partner_skills_detailed || {}).flat() as string[]),
               ...((maid as any).partner_skills || [])]
            : [];
          return (
            <div className="flex items-center gap-2">
              {ctx.selectionMode && (
                <div onClick={(e) => e.stopPropagation()}>
                  <Checkbox checked={ctx.selected} onCheckedChange={ctx.toggleSelect} />
                </div>
              )}
              <Card
                className="flex-1 cursor-pointer transition-shadow hover:shadow-sm"
                onClick={() => navigate(`/maid/${maid.id}`)}
              >
                <CardContent className="flex items-center gap-2.5 p-2.5 sm:gap-3 sm:p-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                    {isCouple ? "👫" : maid.name.charAt(0)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-sm font-medium text-foreground">{cardName}</p>
                      {isCouple && <Badge variant="secondary" className="text-[9px]">COUPLE</Badge>}
                      <span className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[9px] font-medium ${
                        maid.status === "active" ? "bg-success-muted text-success-muted-foreground" : "bg-muted text-muted-foreground"
                      }`}>{maid.status}</span>
                      {(maid as any).is_blacklisted && (
                        <span className="inline-flex items-center rounded-full bg-destructive px-1.5 py-0.5 text-[9px] font-medium text-destructive-foreground">🚫 Blacklisted</span>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap gap-1">
                      {maid.work_area.split(",").slice(0, 3).map((a: string) => (
                        <Badge key={a.trim()} variant="outline" className="text-[9px]">{a.trim()}</Badge>
                      ))}
                      <span className="text-xs text-muted-foreground">· {maid.work_type.replace("_", " ")} · {maid.work_hours}hrs</span>
                    </div>
                    {visibleCols.has("services") && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {maid.services.map((s) => (
                          <span key={s} className="text-[10px] text-muted-foreground">{iconMap[s] || "🔧"} {labelMap[s] || s}</span>
                        ))}
                      </div>
                    )}
                    {visibleCols.has("couple") && isCouple && (aSkills.length > 0 || bSkills.length > 0) && (
                      <div className="mt-1 grid gap-0.5 rounded border border-dashed border-border bg-muted/20 px-1.5 py-1 text-[10px]">
                        <div className="truncate"><span className="font-medium text-foreground">{maid.name}:</span> <span className="text-muted-foreground">{aSkills.slice(0, 4).join(", ") || "—"}</span></div>
                        <div className="truncate"><span className="font-medium text-foreground">{partnerName || "Partner"}:</span> <span className="text-muted-foreground">{bSkills.slice(0, 4).join(", ") || "—"}</span></div>
                      </div>
                    )}
                    {visibleCols.has("completion") && (
                      <div className="mt-1.5">
                        <ProfileCompletionBar percentage={completion.percentage} missing={completion.missing} compact />
                      </div>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    {visibleCols.has("salary") && (
                      <>
                        <p className="text-sm font-bold text-foreground">
                          ₹{maid.salary_expectation?.toLocaleString() || "—"}
                          {isCouple && <span className="text-[9px] font-normal text-muted-foreground"> combined</span>}
                        </p>
                        <p className="text-[10px] text-muted-foreground">{maid.experience_years || 0}y exp</p>
                      </>
                    )}
                    {visibleCols.has("actions") && (
                      <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                        <a href={`tel:${maid.phone}`} className="inline-flex items-center gap-1 text-xs text-primary">
                          <Phone className="h-3 w-3" /> Call
                        </a>
                        <button onClick={() => generateMaidPDF(maid, getTemplate())} className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
                          <FileText className="h-3 w-3" /> PDF
                        </button>
                        <button onClick={() => setWaDialog({ maid })} className="inline-flex items-center gap-1 text-xs text-success hover:underline">
                          <MessageCircle className="h-3 w-3" /> WA
                        </button>
                        <button onClick={() => setDeleteTarget({ id: maid.id, name: maid.name })} className="inline-flex items-center gap-1 text-xs text-destructive hover:underline">
                          <Trash2 className="h-3 w-3" /> Del
                        </button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          );
        }}
      />

      {waDialog && (
        <WhatsAppMessageDialog
          open={!!waDialog}
          onClose={() => setWaDialog(null)}
          recipientName={waDialog.maid.name}
          recipientPhone={waDialog.maid.phone}
          category="maid"
          variables={{
            name: waDialog.maid.name,
            location: waDialog.maid.work_area,
            services: waDialog.maid.services.map((s) => labelMap[s] || s).join(", "),
            salary: waDialog.maid.salary_expectation?.toLocaleString() || "N/A",
            experience: String(waDialog.maid.experience_years || 0),
          }}
        />
      )}

      <BulkCampaignDialog
        open={showCampaign}
        onClose={() => setShowCampaign(false)}
        entityType="maid"
        recipients={rows.filter((m) => selectedIds.has(m.id)).map((m) => ({
          name: m.name,
          phone: m.phone,
          variables: {
            name: m.name,
            location: m.work_area,
            services: m.services.map((s) => labelMap[s] || s).join(", "),
            salary: m.salary_expectation?.toLocaleString() || "N/A",
            experience: String(m.experience_years || 0),
          },
        }))}
      />

      {deleteTarget && (
        <DeleteConfirmDialog
          open={!!deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onConfirm={() => softDeleteMaid(deleteTarget.id, deleteTarget.name)}
          entityName={deleteTarget.name}
          entityType="maid"
        />
      )}
    </AppLayout>
  );
}

function ImportCsvButton() {
  const { isAdmin, isManager } = useUserRole();
  if (!isAdmin && !isManager) return null;
  return (
    <Link to="/import/maids">
      <Button variant="outline" size="sm"><FileUp className="mr-1 h-3 w-3" /> Import CSV</Button>
    </Link>
  );
}
