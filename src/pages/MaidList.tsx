import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import { SERVICE_LABELS, ServiceType, SERVICE_ICONS, MaidProfile } from "@/types/maid";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Search, Phone, Download, FileText, Loader2 } from "lucide-react";
import { exportMaidsToExcel } from "@/lib/exportUtils";
import { generateMaidPDF, DEFAULT_TEMPLATE, ProfileTemplate } from "@/lib/pdfProfile";
import { supabase } from "@/integrations/supabase/client";

export default function MaidList() {
  const [search, setSearch] = useState("");
  const [filterService, setFilterService] = useState<ServiceType | "">("");
  const [maids, setMaids] = useState<MaidProfile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMaids();
  }, []);

  const fetchMaids = async () => {
    setLoading(true);
    const { data, error } = await supabase.from("maids").select("*").order("created_at", { ascending: false });
    if (!error && data) {
      setMaids(data.map((m) => ({
        ...m,
        services: (m.services || []) as ServiceType[],
        skills: (m.skills || {}) as any,
        documents: (m.documents || []) as any,
        languages: (m.languages || []) as string[],
        gender: m.gender as "female" | "male" | "other",
        work_type: m.work_type as any,
        work_hours: m.work_hours as any,
        status: m.status as any,
        lead_source: m.lead_source as any,
      })));
    }
    setLoading(false);
  };

  const filtered = maids.filter((m) => {
    const matchSearch = !search || m.name.toLowerCase().includes(search.toLowerCase()) || m.phone.includes(search) || m.work_area.toLowerCase().includes(search.toLowerCase());
    const matchService = !filterService || m.services.includes(filterService);
    return matchSearch && matchService;
  });

  const getTemplate = (): ProfileTemplate => {
    const saved = localStorage.getItem("profile_template");
    return saved ? JSON.parse(saved) : DEFAULT_TEMPLATE;
  };

  return (
    <AppLayout>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-bold text-foreground">Maid Directory</h2>
        <Button variant="outline" size="sm" onClick={() => exportMaidsToExcel(filtered)}>
          <Download className="mr-1 h-3 w-3" /> Export Excel
        </Button>
      </div>

      <div className="mb-4 space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search by name, phone, or area..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
        </div>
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
                <p className="text-muted-foreground">No maids registered yet.</p>
                <Link to="/register"><Button className="mt-3">Register First Maid</Button></Link>
              </CardContent>
            </Card>
          )}
          <div className="space-y-3">
            {filtered.map((maid) => (
              <Link key={maid.id} to={`/maid/${maid.id}`} className="block">
                <Card className="transition-shadow hover:shadow-md cursor-pointer">
                  <CardContent className="flex items-center gap-4 p-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-lg font-bold text-primary">
                      {maid.name.charAt(0)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-foreground">{maid.name}</p>
                        <Badge variant={maid.status === "active" ? "default" : "secondary"} className="text-[10px]">
                          {maid.status}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {maid.work_area} · {maid.work_type.replace("_", " ")} · {maid.work_hours}hrs
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {maid.services.map((s) => (
                          <span key={s} className="text-[10px] text-muted-foreground">{SERVICE_ICONS[s]} {SERVICE_LABELS[s]}</span>
                        ))}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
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
            ))}
          </div>
        </>
      )}
    </AppLayout>
  );
}
