import { useState, useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import { SERVICE_LABELS, ServiceType, SERVICE_ICONS, MaidProfile } from "@/types/maid";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Phone, Download, FileText, Loader2, X, SlidersHorizontal, ChevronDown, ChevronUp, MessageCircle, CheckSquare, Trash2 } from "lucide-react";
import { exportMaidsToExcel } from "@/lib/exportUtils";
import { generateMaidPDF, DEFAULT_TEMPLATE, ProfileTemplate } from "@/lib/pdfProfile";
import { logActivity } from "@/lib/activityLogger";
import { supabase } from "@/integrations/supabase/client";
import ProfileCompletionBar from "@/components/ProfileCompletionBar";
import { getMaidCompletion } from "@/lib/profileCompletion";
import { MUMBAI_AREAS } from "@/data/serviceSkills";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { getMaidShareText, getWhatsAppShareLink } from "@/lib/whatsappUtils";
import { Checkbox } from "@/components/ui/checkbox";
import WhatsAppMessageDialog from "@/components/WhatsAppMessageDialog";
import BulkCampaignDialog from "@/components/BulkCampaignDialog";
import DeleteConfirmDialog from "@/components/DeleteConfirmDialog";
import { useToast } from "@/hooks/use-toast";

export default function MaidList() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [filterServices, setFilterServices] = useState<ServiceType[]>([]);
  const [filterLocations, setFilterLocations] = useState<string[]>([]);
  const [filterWorkTypes, setFilterWorkTypes] = useState<string[]>([]);
  const [filterSalaryMin, setFilterSalaryMin] = useState<string>("");
  const [filterSalaryMax, setFilterSalaryMax] = useState<string>("");
  const [filterExpMin, setFilterExpMin] = useState<string>("");
  const [filterStatus, setFilterStatus] = useState<string>("");
  const [filterGender, setFilterGender] = useState<string>("");
  const [filterWorkHours, setFilterWorkHours] = useState<string>("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [maids, setMaids] = useState<MaidProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedMaids, setSelectedMaids] = useState<Set<string>>(new Set());
  const [waDialog, setWaDialog] = useState<{ maid: MaidProfile } | null>(null);
  const [showCampaign, setShowCampaign] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [bulkDeleteLimit, setBulkDeleteLimit] = useState(10);

  // Apply URL-based filters from dashboard clicks
  useEffect(() => {
    const filterKey = searchParams.get("filter");
    const filterValue = searchParams.get("value");
    if (filterKey && filterValue) {
      if (filterKey === "service") setFilterServices([filterValue as ServiceType]);
      else if (filterKey === "location") setFilterLocations([filterValue]);
      else if (filterKey === "work_type") setFilterWorkTypes([filterValue]);
    }
  }, [searchParams]);

  useEffect(() => { fetchMaids(); fetchBulkLimit(); }, []);

  const fetchBulkLimit = async () => {
    const { data } = await supabase.from("company_settings").select("bulk_delete_limit").limit(1).maybeSingle();
    if (data && (data as any).bulk_delete_limit) setBulkDeleteLimit((data as any).bulk_delete_limit);
  };

  const { toast } = useToast();

  const fetchMaids = async () => {
    setLoading(true);
    const { data, error } = await supabase.from("maids").select("*").is("deleted_at", null).order("created_at", { ascending: false });
    if (!error && data) setMaids(data as unknown as MaidProfile[]);
    setLoading(false);
  };

  const softDeleteMaid = async (id: string, name: string) => {
    await supabase.from("maids").update({ deleted_at: new Date().toISOString() } as any).eq("id", id);
    logActivity("record_deleted", `Soft-deleted maid "${name}"`, "maid", id);
    toast({ title: `${name} moved to trash` });
    fetchMaids();
  };

  const bulkSoftDelete = async () => {
    if (selectedMaids.size > bulkDeleteLimit) {
      toast({ title: "Limit Exceeded", description: `You can only delete ${bulkDeleteLimit} records at a time. Contact admin to increase.`, variant: "destructive" });
      return;
    }
    for (const id of selectedMaids) {
      await supabase.from("maids").update({ deleted_at: new Date().toISOString() } as any).eq("id", id);
    }
    logActivity("bulk_deleted", `Bulk soft-deleted ${selectedMaids.size} maids`, "maid");
    toast({ title: `${selectedMaids.size} maids moved to trash` });
    exitSelectionMode();
    fetchMaids();
  };

  const exitSelectionMode = () => {
    setSelectionMode(false);
    setSelectedMaids(new Set());
  };

  const toggleService = (s: ServiceType) => {
    setFilterServices((prev) => prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]);
  };

  const toggleLocation = (loc: string) => {
    setFilterLocations((prev) => prev.includes(loc) ? prev.filter((x) => x !== loc) : [...prev, loc]);
  };

  const toggleWorkType = (wt: string) => {
    setFilterWorkTypes((prev) => prev.includes(wt) ? prev.filter((x) => x !== wt) : [...prev, wt]);
  };

  const clearFilters = () => {
    setFilterServices([]);
    setFilterLocations([]);
    setFilterWorkTypes([]);
    setFilterSalaryMin("");
    setFilterSalaryMax("");
    setFilterExpMin("");
    setFilterStatus("");
    setFilterGender("");
    setFilterWorkHours("");
    setSearch("");
    setSearchParams({});
  };

  const hasActiveFilters = filterServices.length > 0 || filterLocations.length > 0 || filterWorkTypes.length > 0 || !!filterSalaryMin || !!filterSalaryMax || !!filterExpMin || !!filterStatus || !!filterGender || !!filterWorkHours || !!search;

  const toggleMaidSelect = (id: string) => {
    setSelectedMaids((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const selectAllFiltered = () => {
    setSelectedMaids(new Set(filtered.map((m) => m.id)));
  };

  const clearSelection = () => setSelectedMaids(new Set());

  // Unique locations from data
  const availableLocations = useMemo(() => {
    const locs = new Set<string>();
    maids.forEach((m) => m.work_area.split(",").forEach((a) => locs.add(a.trim())));
    MUMBAI_AREAS.forEach((a) => locs.add(a));
    return Array.from(locs).sort();
  }, [maids]);

  const filtered = maids.filter((m) => {
    const matchSearch = !search || m.name.toLowerCase().includes(search.toLowerCase()) || m.phone.includes(search) || m.work_area.toLowerCase().includes(search.toLowerCase());
    // Multi-service: maid must have ALL selected services
    const matchService = filterServices.length === 0 || filterServices.every((s) => m.services.includes(s));
    // Multi-location: maid must work in ANY of the selected locations
    const matchLocation = filterLocations.length === 0 || filterLocations.some((loc) => m.work_area.toLowerCase().includes(loc.toLowerCase()));
    const matchWorkType = filterWorkTypes.length === 0 || filterWorkTypes.includes(m.work_type);
    const matchSalaryMin = !filterSalaryMin || (m.salary_expectation && m.salary_expectation >= parseInt(filterSalaryMin));
    const matchSalaryMax = !filterSalaryMax || (m.salary_expectation && m.salary_expectation <= parseInt(filterSalaryMax));
    const matchExp = !filterExpMin || (m.experience_years && m.experience_years >= parseInt(filterExpMin));
    const matchStatus = !filterStatus || m.status === filterStatus;
    const matchGender = !filterGender || m.gender === filterGender;
    const matchHours = !filterWorkHours || m.work_hours === filterWorkHours;
    return matchSearch && matchService && matchLocation && matchWorkType && matchSalaryMin && matchSalaryMax && matchExp && matchStatus && matchGender && matchHours;
  });

  const getTemplate = (): ProfileTemplate => {
    const saved = localStorage.getItem("profile_template");
    return saved ? JSON.parse(saved) : DEFAULT_TEMPLATE;
  };

  const activeFilterCount = filterServices.length + filterLocations.length + filterWorkTypes.length + (filterSalaryMin ? 1 : 0) + (filterSalaryMax ? 1 : 0) + (filterExpMin ? 1 : 0) + (filterStatus ? 1 : 0) + (filterGender ? 1 : 0) + (filterWorkHours ? 1 : 0);

  return (
    <AppLayout>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-xl font-bold text-foreground">Maid Directory</h2>
        <div className="flex items-center gap-2">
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
              <Button size="sm" className="bg-green-600 hover:bg-green-700" onClick={() => setShowCampaign(true)}>
                <MessageCircle className="mr-1 h-3 w-3" /> WhatsApp ({selectedMaids.size})
              </Button>
              <Button size="sm" variant="destructive" onClick={bulkSoftDelete}>
                <Trash2 className="mr-1 h-3 w-3" /> Delete ({selectedMaids.size})
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Multi-select controls — only in selection mode */}
      {selectionMode && filtered.length > 0 && (
        <div className="mb-2 flex items-center gap-2">
          <Checkbox
            checked={selectedMaids.size === filtered.length && filtered.length > 0}
            onCheckedChange={(checked) => checked ? selectAllFiltered() : clearSelection()}
          />
          <span className="text-xs text-muted-foreground">
            {selectedMaids.size > 0 ? `${selectedMaids.size} selected` : "Select all"}
          </span>
        </div>
      )}

      <div className="mb-4 space-y-3">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search by name, phone, or area..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
        </div>

        {/* Service multi-select badges */}
        <div>
          <p className="mb-1.5 text-xs font-medium text-muted-foreground">Services (select multiple)</p>
          <div className="flex flex-wrap gap-2">
            <Badge variant={filterServices.length === 0 ? "default" : "outline"} className="cursor-pointer" onClick={() => setFilterServices([])}>All</Badge>
            {(Object.keys(SERVICE_LABELS) as ServiceType[]).map((s) => (
              <Badge key={s} variant={filterServices.includes(s) ? "default" : "outline"} className="cursor-pointer" onClick={() => toggleService(s)}>
                {SERVICE_ICONS[s]} {SERVICE_LABELS[s]}
              </Badge>
            ))}
          </div>
        </div>

        {/* Advanced filters toggle */}
        <Collapsible open={showAdvanced} onOpenChange={setShowAdvanced}>
          <CollapsibleTrigger asChild>
            <Button variant="outline" size="sm" className="w-full justify-between">
              <span className="flex items-center gap-2">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                More Filters {activeFilterCount > 0 && <Badge variant="default" className="text-[10px] h-5 px-1.5">{activeFilterCount}</Badge>}
              </span>
              {showAdvanced ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="mt-3 space-y-3">
            {/* Location multi-select */}
            <div>
              <p className="mb-1.5 text-xs font-medium text-muted-foreground">Locations (select multiple)</p>
              <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
                {availableLocations.slice(0, 30).map((loc) => (
                  <Badge key={loc} variant={filterLocations.includes(loc) ? "default" : "outline"} className="cursor-pointer text-[11px]" onClick={() => toggleLocation(loc)}>
                    {loc}
                  </Badge>
                ))}
              </div>
            </div>

            {/* Work type multi-select */}
            <div>
              <p className="mb-1.5 text-xs font-medium text-muted-foreground">Work Type</p>
              <div className="flex flex-wrap gap-2">
                {[{ val: "full_time", label: "Full Time" }, { val: "part_time", label: "Part Time" }, { val: "live_in", label: "Live In" }].map(({ val, label }) => (
                  <Badge key={val} variant={filterWorkTypes.includes(val) ? "default" : "outline"} className="cursor-pointer" onClick={() => toggleWorkType(val)}>
                    {label}
                  </Badge>
                ))}
              </div>
            </div>

            {/* Row: Salary, Experience, Status, Gender, Hours */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">Salary Min (₹)</p>
                <Input type="number" placeholder="e.g. 10000" value={filterSalaryMin} onChange={(e) => setFilterSalaryMin(e.target.value)} className="h-8 text-xs" />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">Salary Max (₹)</p>
                <Input type="number" placeholder="e.g. 20000" value={filterSalaryMax} onChange={(e) => setFilterSalaryMax(e.target.value)} className="h-8 text-xs" />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">Min Experience (yrs)</p>
                <Input type="number" placeholder="e.g. 2" value={filterExpMin} onChange={(e) => setFilterExpMin(e.target.value)} className="h-8 text-xs" />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">Status</p>
                <Select value={filterStatus} onValueChange={setFilterStatus}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Any" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                    <SelectItem value="on_hold">On Hold</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">Gender</p>
                <Select value={filterGender} onValueChange={setFilterGender}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Any" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="female">Female</SelectItem>
                    <SelectItem value="male">Male</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">Work Hours</p>
                <Select value={filterWorkHours} onValueChange={setFilterWorkHours}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Any" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="8">8 Hours</SelectItem>
                    <SelectItem value="10">10 Hours</SelectItem>
                    <SelectItem value="12">12 Hours</SelectItem>
                    <SelectItem value="24">24 Hours</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CollapsibleContent>
        </Collapsible>

        {/* Active filters display */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-muted-foreground">Active:</span>
            {filterServices.map((s) => (
              <Badge key={s} variant="default" className="gap-1 text-[10px]">
                {SERVICE_ICONS[s]} {SERVICE_LABELS[s]}
                <X className="h-3 w-3 cursor-pointer" onClick={() => toggleService(s)} />
              </Badge>
            ))}
            {filterLocations.map((loc) => (
              <Badge key={loc} variant="default" className="gap-1 text-[10px]">
                📍 {loc}
                <X className="h-3 w-3 cursor-pointer" onClick={() => toggleLocation(loc)} />
              </Badge>
            ))}
            {filterWorkTypes.map((wt) => (
              <Badge key={wt} variant="default" className="gap-1 text-[10px]">
                {wt.replace("_", " ")}
                <X className="h-3 w-3 cursor-pointer" onClick={() => toggleWorkType(wt)} />
              </Badge>
            ))}
            {filterSalaryMin && <Badge variant="default" className="gap-1 text-[10px]">₹{filterSalaryMin}+ <X className="h-3 w-3 cursor-pointer" onClick={() => setFilterSalaryMin("")} /></Badge>}
            {filterSalaryMax && <Badge variant="default" className="gap-1 text-[10px]">≤₹{filterSalaryMax} <X className="h-3 w-3 cursor-pointer" onClick={() => setFilterSalaryMax("")} /></Badge>}
            {filterExpMin && <Badge variant="default" className="gap-1 text-[10px]">{filterExpMin}y+ exp <X className="h-3 w-3 cursor-pointer" onClick={() => setFilterExpMin("")} /></Badge>}
            {filterStatus && <Badge variant="default" className="gap-1 text-[10px]">{filterStatus} <X className="h-3 w-3 cursor-pointer" onClick={() => setFilterStatus("")} /></Badge>}
            {filterGender && <Badge variant="default" className="gap-1 text-[10px]">{filterGender} <X className="h-3 w-3 cursor-pointer" onClick={() => setFilterGender("")} /></Badge>}
            {filterWorkHours && <Badge variant="default" className="gap-1 text-[10px]">{filterWorkHours}hrs <X className="h-3 w-3 cursor-pointer" onClick={() => setFilterWorkHours("")} /></Badge>}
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
          <p className="mb-3 text-sm text-muted-foreground">{filtered.length} maids found</p>
          {filtered.length === 0 && (
            <Card>
              <CardContent className="p-8 text-center">
                <p className="text-muted-foreground">No maids found matching your filters.</p>
                {hasActiveFilters && <Button variant="outline" className="mt-3" onClick={clearFilters}>Clear Filters</Button>}
                {!hasActiveFilters && <Link to="/register"><Button className="mt-3">Register First Maid</Button></Link>}
              </CardContent>
            </Card>
          )}
          <div className="space-y-3">
            {filtered.map((maid) => {
              const completion = getMaidCompletion(maid);
              return (
                <div key={maid.id} className="flex items-center gap-2">
                  {selectionMode && (
                    <div onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        checked={selectedMaids.has(maid.id)}
                        onCheckedChange={() => toggleMaidSelect(maid.id)}
                      />
                    </div>
                  )}
                  <Link to={`/maid/${maid.id}`} className="block flex-1">
                    <Card className="transition-shadow hover:shadow-md cursor-pointer">
                      <CardContent className="flex items-start gap-3 p-3 sm:items-center sm:gap-4 sm:p-4">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-base font-bold text-primary sm:h-12 sm:w-12 sm:text-lg">
                          {maid.name.charAt(0)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="font-medium text-foreground truncate">{maid.name}</p>
                            <Badge variant={maid.status === "active" ? "default" : "secondary"} className="text-[10px] shrink-0">
                              {maid.status}
                            </Badge>
                          </div>
                          <div className="flex flex-wrap gap-1 mt-0.5">
                            {maid.work_area.split(",").slice(0, 3).map((a: string) => (
                              <Badge key={a.trim()} variant="outline" className="text-[9px]">{a.trim()}</Badge>
                            ))}
                            <span className="text-xs text-muted-foreground">· {maid.work_type.replace("_", " ")} · {maid.work_hours}hrs</span>
                          </div>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {maid.services.map((s) => (
                              <span key={s} className="text-[10px] text-muted-foreground">{SERVICE_ICONS[s]} {SERVICE_LABELS[s]}</span>
                            ))}
                          </div>
                          <div className="mt-1.5">
                            <ProfileCompletionBar percentage={completion.percentage} missing={completion.missing} compact />
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <p className="text-sm font-bold text-foreground">₹{maid.salary_expectation?.toLocaleString() || "—"}</p>
                          <p className="text-[10px] text-muted-foreground">{maid.experience_years || 0}y exp</p>
                          <div className="flex gap-2" onClick={(e) => e.preventDefault()}>
                            <a href={`tel:${maid.phone}`} className="inline-flex items-center gap-1 text-xs text-primary">
                              <Phone className="h-3 w-3" /> Call
                            </a>
                            <button onClick={(e) => { e.preventDefault(); generateMaidPDF(maid, getTemplate()); }} className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
                              <FileText className="h-3 w-3" /> PDF
                            </button>
                            <button onClick={(e) => {
                              e.preventDefault();
                              setWaDialog({ maid });
                            }} className="inline-flex items-center gap-1 text-xs text-green-600 hover:underline">
                              <MessageCircle className="h-3 w-3" /> WA
                            </button>
                            <button onClick={(e) => {
                              e.preventDefault();
                              setDeleteTarget({ id: maid.id, name: maid.name });
                            }} className="inline-flex items-center gap-1 text-xs text-destructive hover:underline">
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
        </>
      )}

      {/* WhatsApp Message Dialog */}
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
            services: waDialog.maid.services.map((s) => SERVICE_LABELS[s]).join(", "),
            salary: waDialog.maid.salary_expectation?.toLocaleString() || "N/A",
            experience: String(waDialog.maid.experience_years || 0),
          }}
        />
      )}

      {/* Bulk Campaign Dialog */}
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
            services: m.services.map((s) => SERVICE_LABELS[s]).join(", "),
            salary: m.salary_expectation?.toLocaleString() || "N/A",
            experience: String(m.experience_years || 0),
          },
        }))}
      />

      {/* Delete confirmation */}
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
