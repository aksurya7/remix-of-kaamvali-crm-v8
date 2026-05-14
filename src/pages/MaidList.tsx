import { useState, useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import { MaidProfile } from "@/types/maid";
import { useServiceCategories } from "@/hooks/useServiceCategories";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Search, Phone, Download, FileText, Loader2, X, MessageCircle, CheckSquare, Trash2, UserPlus, FileUp, ChevronLeft, ChevronRight } from "lucide-react";
import { useUserRole } from "@/hooks/useUserRole";
import { exportMaidsToExcel } from "@/lib/exportUtils";
import { generateMaidPDF, DEFAULT_TEMPLATE, ProfileTemplate } from "@/lib/pdfProfile";
import { logActivity } from "@/lib/activityLogger";
import { supabase } from "@/integrations/supabase/client";
import ProfileCompletionBar from "@/components/ProfileCompletionBar";
import { getMaidCompletion } from "@/lib/profileCompletion";
import { Checkbox } from "@/components/ui/checkbox";
import WhatsAppMessageDialog from "@/components/WhatsAppMessageDialog";
import BulkCampaignDialog from "@/components/BulkCampaignDialog";
import DeleteConfirmDialog from "@/components/DeleteConfirmDialog";
import { useToast } from "@/hooks/use-toast";
import FilterConditionBuilder, { FilterCondition, FilterDefinition } from "@/components/shared/FilterConditionBuilder";
import ServiceQuickFilter from "@/components/shared/ServiceQuickFilter";
import { useEntityList } from "@/hooks/useEntityList";
import { maidsRegistry } from "@/lib/filters/registries/maidsRegistry";
import type { AppliedFilter } from "@/lib/filters/types";

const PAGE_SIZE = 50;

export default function MaidList() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [filterConditions, setFilterConditions] = useState<FilterCondition[]>([]);
  const [page, setPage] = useState(0);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedMaids, setSelectedMaids] = useState<Set<string>>(new Set());
  const [waDialog, setWaDialog] = useState<{ maid: MaidProfile } | null>(null);
  const [showCampaign, setShowCampaign] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [bulkDeleteLimit, setBulkDeleteLimit] = useState(10);
  const { toast } = useToast();
  const { categories, labelMap, iconMap } = useServiceCategories();

  const [filterServices, setFilterServices] = useState<string[]>([]);

  // URL-based filter from dashboard
  useEffect(() => {
    const filterKey = searchParams.get("filter");
    const filterValue = searchParams.get("value");
    if (filterKey === "service" && filterValue) setFilterServices([filterValue]);
  }, [searchParams]);

  useEffect(() => { fetchBulkLimit(); }, []);
  const fetchBulkLimit = async () => {
    const { data } = await supabase.from("company_settings").select("bulk_delete_limit").limit(1).maybeSingle();
    if (data && (data as any).bulk_delete_limit) setBulkDeleteLimit((data as any).bulk_delete_limit);
  };

  const getConditionValue = (type: string) => filterConditions.find((c) => c.type === type)?.value;

  // Build server-side filters from UI state
  const appliedFilters = useMemo<AppliedFilter[]>(() => {
    const out: AppliedFilter[] = [];
    if (filterServices.length) out.push({ field: "services", op: "contains", value: filterServices });

    const loc = getConditionValue("location");
    if (loc) out.push({ field: "work_area", op: "ilike", value: loc });

    const wt = getConditionValue("work_type") as string[] | undefined;
    if (wt?.length) out.push({ field: "work_type", op: "in", value: wt });

    const sal = getConditionValue("salary") as any;
    if (sal && (sal.min || sal.max)) out.push({
      field: "salary_expectation", op: "between",
      value: { min: sal.min ? parseInt(sal.min) : undefined, max: sal.max ? parseInt(sal.max) : undefined },
    });

    const exp = getConditionValue("experience") as any;
    if (exp?.min) out.push({ field: "experience_years", op: "gte", value: parseInt(exp.min) });

    const status = getConditionValue("status");
    if (status) out.push({ field: "status", op: "eq", value: status });

    const gender = getConditionValue("gender");
    if (gender) out.push({ field: "gender", op: "eq", value: gender });

    const hours = getConditionValue("hours");
    if (hours) out.push({ field: "work_hours", op: "eq", value: hours });

    const rel = getConditionValue("religion");
    if (rel) out.push({ field: "religion", op: "ilike", value: rel });

    const age = getConditionValue("age") as any;
    if (age && (age.min || age.max)) out.push({
      field: "age", op: "between",
      value: { min: age.min ? parseInt(age.min) : undefined, max: age.max ? parseInt(age.max) : undefined },
    });

    const bl = getConditionValue("blacklisted");
    if (bl === "yes") out.push({ field: "is_blacklisted", op: "eq", value: true });
    if (bl === "no") out.push({ field: "is_blacklisted", op: "eq", value: false });

    const wtype = getConditionValue("worker_type");
    if (wtype) out.push({ field: "worker_type", op: "eq", value: wtype });

    return out;
  }, [filterServices, filterConditions]);

  // Reset page when filters/search change
  useEffect(() => { setPage(0); }, [appliedFilters, search]);

  const list = useEntityList<MaidProfile>(maidsRegistry, {
    filters: appliedFilters,
    search,
    page,
    pageSize: PAGE_SIZE,
  });

  // Client-side post-filter for deep JSON conditions only
  const filtered = useMemo(() => {
    const cskVal = getConditionValue("couple_skill") as string | undefined;
    const cliVal = getConditionValue("couple_live_in");
    if (!cskVal && !cliVal) return list.data;
    return list.data.filter((m) => {
      let ok = true;
      if (cskVal) {
        const all = [
          ...Object.values((m as any).skills || {}).flat(),
          ...Object.values((m as any).partner_skills_detailed || {}).flat(),
          ...((m as any).partner_skills || []),
        ].map((s: any) => String(s).toLowerCase());
        ok = ok && (m as any).worker_type === "couple" && all.some((s) => s.includes(cskVal));
      }
      if (cliVal) ok = ok && (m as any).worker_type === "couple" && (m as any).both_live_in;
      return ok;
    });
  }, [list.data, filterConditions]);

  const softDeleteMaid = async (id: string, name: string) => {
    await supabase.from("maids").update({ deleted_at: new Date().toISOString() } as any).eq("id", id);
    logActivity("record_deleted", `Soft-deleted maid "${name}"`, "maid", id);
    toast({ title: `${name} moved to trash` });
    list.refetch();
  };

  const bulkSoftDelete = async () => {
    if (selectedMaids.size > bulkDeleteLimit) {
      toast({ title: "Limit Exceeded", description: `You can only delete ${bulkDeleteLimit} records at a time.`, variant: "destructive" });
      return;
    }
    for (const id of selectedMaids) {
      await supabase.from("maids").update({ deleted_at: new Date().toISOString() } as any).eq("id", id);
    }
    logActivity("bulk_deleted", `Bulk soft-deleted ${selectedMaids.size} maids`, "maid");
    toast({ title: `${selectedMaids.size} maids moved to trash` });
    exitSelectionMode();
    list.refetch();
  };

  const exitSelectionMode = () => { setSelectionMode(false); setSelectedMaids(new Set()); };
  const toggleService = (s: string) => setFilterServices((p) => p.includes(s) ? p.filter((x) => x !== s) : [...p, s]);
  const toggleMaidSelect = (id: string) => {
    setSelectedMaids((prev) => { const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next; });
  };
  const selectAllFiltered = () => setSelectedMaids(new Set(filtered.map((m) => m.id)));
  const clearSelection = () => setSelectedMaids(new Set());

  const filterDefinitions: FilterDefinition[] = useMemo(() => [
    { type: "location", label: "Location", icon: "📍", render: "smart-select", fieldName: "location" },
    { type: "work_type", label: "Work Type", icon: "⏰", render: "multi-badge", options: [
      { value: "full_time", label: "Full Time" }, { value: "part_time", label: "Part Time" }, { value: "live_in", label: "Live In" },
    ]},
    { type: "salary", label: "Salary Range", icon: "₹", render: "range" },
    { type: "experience", label: "Min Experience", icon: "📊", render: "range" },
    { type: "status", label: "Status", icon: "🔘", render: "select", options: [
      { value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }, { value: "on_hold", label: "On Hold" },
    ]},
    { type: "blacklisted", label: "Blacklisted", icon: "🚫", render: "select", options: [
      { value: "yes", label: "Blacklisted Only" }, { value: "no", label: "Exclude Blacklisted" },
    ]},
    { type: "gender", label: "Gender", icon: "👤", render: "select", options: [
      { value: "female", label: "Female" }, { value: "male", label: "Male" },
    ]},
    { type: "worker_type", label: "Worker Type", icon: "👫", render: "select", options: [
      { value: "single_female", label: "Single Female" },
      { value: "single_male", label: "Single Male" },
      { value: "couple", label: "Couple" },
    ]},
    { type: "couple_skill", label: "Couple Has Skill", icon: "🛠️", render: "select", options: [
      { value: "driver", label: "Driver" },
      { value: "cook", label: "Cook" },
      { value: "gardening", label: "Gardening" },
      { value: "watchman", label: "Watchman" },
      { value: "cleaning", label: "Cleaning" },
      { value: "caretaker", label: "Caretaker" },
    ]},
    { type: "couple_live_in", label: "Couple Live-in", icon: "🏠", render: "select", options: [
      { value: "yes", label: "Both Live-in Only" },
    ]},
    { type: "hours", label: "Work Hours", icon: "🕐", render: "select", options: [
      { value: "8", label: "8 Hours" }, { value: "10", label: "10 Hours" }, { value: "12", label: "12 Hours" }, { value: "24", label: "24 Hours" },
    ]},
    { type: "religion", label: "Religion", icon: "🙏", render: "smart-select", fieldName: "religion" },
    { type: "age", label: "Age Range", icon: "🎂", render: "range" },
  ], []);

  const hasActiveFilters = filterServices.length > 0 || filterConditions.length > 0 || !!search;

  const clearFilters = () => {
    setFilterServices([]);
    setFilterConditions([]);
    setSearch("");
    setSearchParams({});
  };

  const getTemplate = (): ProfileTemplate => {
    const saved = localStorage.getItem("profile_template");
    return saved ? JSON.parse(saved) : DEFAULT_TEMPLATE;
  };

  const loading = list.isLoading;

  return (
    <AppLayout>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-xl font-bold text-foreground">Maid Directory</h2>
        <div className="flex items-center gap-2">
          <Link to="/register">
            <Button size="sm">
              <UserPlus className="mr-1 h-3 w-3" /> Add Maid
            </Button>
          </Link>
          <ImportCsvButton />
          <Button variant="outline" size="sm" onClick={() => { exportMaidsToExcel(filtered); logActivity("data_exported", `Exported ${filtered.length} maids`); }}>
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
          {selectionMode && selectedMaids.size > 0 && (
            <>
              <Button size="sm" className="bg-success hover:bg-success/90 text-success-foreground" onClick={() => setShowCampaign(true)}>
                <MessageCircle className="mr-1 h-3 w-3" /> WhatsApp ({selectedMaids.size})
              </Button>
              <Button size="sm" variant="destructive" onClick={bulkSoftDelete}>
                <Trash2 className="mr-1 h-3 w-3" /> Delete ({selectedMaids.size})
              </Button>
            </>
          )}
        </div>
      </div>

      {selectionMode && filtered.length > 0 && (
        <div className="mb-2 flex items-center gap-2">
          <Checkbox
            checked={selectedMaids.size === filtered.length && filtered.length > 0}
            onCheckedChange={(checked) => checked ? selectAllFiltered() : clearSelection()}
          />
          <span className="text-xs text-muted-foreground">
            {selectedMaids.size > 0 ? `${selectedMaids.size} selected` : "Select all on page"}
          </span>
        </div>
      )}

      <div className="mb-4 space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search by name, phone, or area..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
        </div>

        <ServiceQuickFilter selected={filterServices} onChange={setFilterServices} />

        <FilterConditionBuilder
          definitions={filterDefinitions}
          conditions={filterConditions}
          onChange={setFilterConditions}
        />

        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-muted-foreground">Active:</span>
            {filterServices.map((s) => (
              <Badge key={s} variant="default" className="gap-1 text-[10px]">
                {iconMap[s]} {labelMap[s]}
                <X className="h-3 w-3 cursor-pointer" onClick={() => toggleService(s)} />
              </Badge>
            ))}
            <button className="text-xs text-primary hover:underline" onClick={clearFilters}>Clear all</button>
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : (
        <>
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              {list.total.toLocaleString()} maids · showing {filtered.length} on page {page + 1} of {list.pageCount}
              {list.isFetching && <Loader2 className="ml-2 inline h-3 w-3 animate-spin" />}
            </p>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
                <ChevronLeft className="h-3 w-3" />
              </Button>
              <Button variant="outline" size="sm" disabled={page + 1 >= list.pageCount} onClick={() => setPage((p) => p + 1)}>
                <ChevronRight className="h-3 w-3" />
              </Button>
            </div>
          </div>
          {filtered.length === 0 && (
            <Card>
              <CardContent className="p-8 text-center">
                <p className="text-muted-foreground">No maids found matching your filters.</p>
                {hasActiveFilters && <Button variant="outline" className="mt-3" onClick={clearFilters}>Clear Filters</Button>}
                {!hasActiveFilters && <Link to="/register"><Button className="mt-3">Register First Maid</Button></Link>}
              </CardContent>
            </Card>
          )}
          <div className="space-y-1.5">
            {filtered.map((maid) => {
              const completion = getMaidCompletion(maid);
              const isCouple = (maid as any).worker_type === "couple";
              const partnerName = (maid as any).partner_name as string | undefined;
              const cardName = isCouple && partnerName ? `${maid.name} + ${partnerName}` : maid.name;
              const aSkills: string[] = Object.values((maid as any).skills || {}).flat() as string[];
              const bSkills: string[] = isCouple
                ? ([...(Object.values((maid as any).partner_skills_detailed || {}).flat() as string[]), ...((maid as any).partner_skills || [])])
                : [];
              return (
                <div key={maid.id} className="flex items-center gap-2">
                  {selectionMode && (
                    <div onClick={(e) => e.stopPropagation()}>
                      <Checkbox checked={selectedMaids.has(maid.id)} onCheckedChange={() => toggleMaidSelect(maid.id)} />
                    </div>
                  )}
                  <Link to={`/maid/${maid.id}`} className="block flex-1">
                     <Card className="transition-shadow hover:shadow-sm cursor-pointer">
                       <CardContent className="flex items-center gap-2.5 p-2.5 sm:gap-3 sm:p-3">
                         <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                           {isCouple ? "👫" : maid.name.charAt(0)}
                         </div>
                         <div className="min-w-0 flex-1">
                           <div className="flex items-center gap-1.5 flex-wrap">
                             <p className="text-sm font-medium text-foreground truncate">{cardName}</p>
                             {isCouple && <Badge variant="secondary" className="text-[9px]">COUPLE</Badge>}
                              <span className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[9px] font-medium ${
                                maid.status === "active" ? "bg-success-muted text-success-muted-foreground" : "bg-muted text-muted-foreground"
                              }`}>{maid.status}</span>
                              {(maid as any).is_blacklisted && (
                                <span className="inline-flex items-center rounded-full px-1.5 py-0.5 text-[9px] font-medium bg-destructive text-destructive-foreground">🚫 Blacklisted</span>
                              )}
                           </div>
                          <div className="flex flex-wrap gap-1 mt-0.5">
                            {maid.work_area.split(",").slice(0, 3).map((a: string) => (
                              <Badge key={a.trim()} variant="outline" className="text-[9px]">{a.trim()}</Badge>
                            ))}
                            <span className="text-xs text-muted-foreground">· {maid.work_type.replace("_", " ")} · {maid.work_hours}hrs</span>
                          </div>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {maid.services.map((s) => (
                              <span key={s} className="text-[10px] text-muted-foreground">{iconMap[s] || "🔧"} {labelMap[s] || s}</span>
                            ))}
                          </div>
                          {isCouple && (aSkills.length > 0 || bSkills.length > 0) && (
                            <div className="mt-1 grid gap-0.5 rounded border border-dashed border-border bg-muted/20 px-1.5 py-1 text-[10px]">
                              <div className="truncate"><span className="font-medium text-foreground">{maid.name}:</span> <span className="text-muted-foreground">{aSkills.slice(0, 4).join(", ") || "—"}</span></div>
                              <div className="truncate"><span className="font-medium text-foreground">{partnerName || "Partner"}:</span> <span className="text-muted-foreground">{bSkills.slice(0, 4).join(", ") || "—"}</span></div>
                            </div>
                          )}
                          <div className="mt-1.5">
                            <ProfileCompletionBar percentage={completion.percentage} missing={completion.missing} compact />
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <p className="text-sm font-bold text-foreground">₹{maid.salary_expectation?.toLocaleString() || "—"}{isCouple && <span className="text-[9px] font-normal text-muted-foreground"> combined</span>}</p>
                          <p className="text-[10px] text-muted-foreground">{maid.experience_years || 0}y exp</p>
                          <div className="flex gap-2" onClick={(e) => e.preventDefault()}>
                            <a href={`tel:${maid.phone}`} className="inline-flex items-center gap-1 text-xs text-primary">
                              <Phone className="h-3 w-3" /> Call
                            </a>
                            <button onClick={(e) => { e.preventDefault(); generateMaidPDF(maid, getTemplate()); }} className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
                              <FileText className="h-3 w-3" /> PDF
                            </button>
                            <button onClick={(e) => { e.preventDefault(); setWaDialog({ maid }); }} className="inline-flex items-center gap-1 text-xs text-success hover:underline">
                              <MessageCircle className="h-3 w-3" /> WA
                            </button>
                            <button onClick={(e) => { e.preventDefault(); setDeleteTarget({ id: maid.id, name: maid.name }); }} className="inline-flex items-center gap-1 text-xs text-destructive hover:underline">
                              <Trash2 className="h-3 w-3" /> Del
                            </button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                </div>
              );
            })}
          </div>

          {list.pageCount > 1 && (
            <div className="mt-4 flex items-center justify-center gap-2">
              <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
                <ChevronLeft className="mr-1 h-3 w-3" /> Prev
              </Button>
              <span className="text-xs text-muted-foreground">Page {page + 1} of {list.pageCount}</span>
              <Button variant="outline" size="sm" disabled={page + 1 >= list.pageCount} onClick={() => setPage((p) => p + 1)}>
                Next <ChevronRight className="ml-1 h-3 w-3" />
              </Button>
            </div>
          )}
        </>
      )}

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
        recipients={filtered.filter((m) => selectedMaids.has(m.id)).map((m) => ({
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
      <Button variant="outline" size="sm">
        <FileUp className="mr-1 h-3 w-3" /> Import CSV
      </Button>
    </Link>
  );
}
