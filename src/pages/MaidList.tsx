import { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import { SERVICE_LABELS, ServiceType, SERVICE_ICONS, MaidProfile } from "@/types/maid";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Search, Phone, Download, FileText, Loader2, X } from "lucide-react";
import { exportMaidsToExcel } from "@/lib/exportUtils";
import { generateMaidPDF, DEFAULT_TEMPLATE, ProfileTemplate } from "@/lib/pdfProfile";
import { logActivity } from "@/lib/activityLogger";
import { supabase } from "@/integrations/supabase/client";
import ProfileCompletionBar from "@/components/ProfileCompletionBar";
import { getMaidCompletion } from "@/lib/profileCompletion";

export default function MaidList() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [filterService, setFilterService] = useState<ServiceType | "">("");
  const [filterLocation, setFilterLocation] = useState("");
  const [filterWorkType, setFilterWorkType] = useState("");
  const [maids, setMaids] = useState<MaidProfile[]>([]);
  const [loading, setLoading] = useState(true);

  // Apply URL-based filters from dashboard clicks
  useEffect(() => {
    const filterKey = searchParams.get("filter");
    const filterValue = searchParams.get("value");
    if (filterKey && filterValue) {
      if (filterKey === "service") setFilterService(filterValue as ServiceType);
      else if (filterKey === "location") setFilterLocation(filterValue);
      else if (filterKey === "work_type") setFilterWorkType(filterValue);
    }
  }, [searchParams]);

  useEffect(() => { fetchMaids(); }, []);

  const fetchMaids = async () => {
    setLoading(true);
    const { data, error } = await supabase.from("maids").select("*").order("created_at", { ascending: false });
    if (!error && data) setMaids(data as unknown as MaidProfile[]);
    setLoading(false);
  };

  const clearFilters = () => {
    setFilterService("");
    setFilterLocation("");
    setFilterWorkType("");
    setSearch("");
    setSearchParams({});
  };

  const hasActiveFilters = !!filterService || !!filterLocation || !!filterWorkType || !!search;

  const filtered = maids.filter((m) => {
    const matchSearch = !search || m.name.toLowerCase().includes(search.toLowerCase()) || m.phone.includes(search) || m.work_area.toLowerCase().includes(search.toLowerCase());
    const matchService = !filterService || m.services.includes(filterService);
    const matchLocation = !filterLocation || m.work_area.toLowerCase().includes(filterLocation.toLowerCase());
    const matchWorkType = !filterWorkType || m.work_type === filterWorkType;
    return matchSearch && matchService && matchLocation && matchWorkType;
  });

  const getTemplate = (): ProfileTemplate => {
    const saved = localStorage.getItem("profile_template");
    return saved ? JSON.parse(saved) : DEFAULT_TEMPLATE;
  };

  return (
    <AppLayout>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-xl font-bold text-foreground">Maid Directory</h2>
        <Button variant="outline" size="sm" onClick={() => { exportMaidsToExcel(filtered); logActivity("data_exported", `Exported ${filtered.length} maids`); }}>
          <Download className="mr-1 h-3 w-3" /> Export Excel
        </Button>
      </div>

      <div className="mb-4 space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search by name, phone, or area..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
        </div>

        {/* Active filters display */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground">Filters:</span>
            {filterService && (
              <Badge variant="default" className="gap-1 text-xs">
                {SERVICE_LABELS[filterService]}
                <X className="h-3 w-3 cursor-pointer" onClick={() => setFilterService("")} />
              </Badge>
            )}
            {filterLocation && (
              <Badge variant="default" className="gap-1 text-xs">
                📍 {filterLocation}
                <X className="h-3 w-3 cursor-pointer" onClick={() => setFilterLocation("")} />
              </Badge>
            )}
            {filterWorkType && (
              <Badge variant="default" className="gap-1 text-xs">
                {filterWorkType.replace("_", " ")}
                <X className="h-3 w-3 cursor-pointer" onClick={() => setFilterWorkType("")} />
              </Badge>
            )}
            <button className="text-xs text-primary hover:underline" onClick={clearFilters}>Clear all</button>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <Badge variant={filterService === "" ? "default" : "outline"} className="cursor-pointer" onClick={() => setFilterService("")}>All</Badge>
          {(Object.keys(SERVICE_LABELS) as ServiceType[]).map((s) => (
            <Badge key={s} variant={filterService === s ? "default" : "outline"} className="cursor-pointer" onClick={() => setFilterService(s)}>
              {SERVICE_ICONS[s]} {SERVICE_LABELS[s]}
            </Badge>
          ))}
        </div>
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
                <Link key={maid.id} to={`/maid/${maid.id}`} className="block">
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
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </AppLayout>
  );
}
