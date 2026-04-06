import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import StatCard from "@/components/dashboard/StatCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SERVICE_LABELS, ServiceType } from "@/types/maid";
import { Users, UserCheck, UserX, UserPlus, IndianRupee, TrendingUp, Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { exportAllToExcel } from "@/lib/exportUtils";
import { supabase } from "@/integrations/supabase/client";
import { logActivity } from "@/lib/activityLogger";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { BarChart, Bar, XAxis, YAxis, PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";

const CHART_COLORS = [
  "hsl(24, 95%, 53%)", "hsl(145, 63%, 42%)", "hsl(210, 70%, 55%)",
  "hsl(280, 60%, 55%)", "hsl(340, 65%, 55%)", "hsl(50, 80%, 50%)",
  "hsl(180, 50%, 45%)", "hsl(0, 70%, 55%)",
];

const CustomTooltip = ({ active, payload, label, suffix }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-md">
      <p className="font-medium text-foreground">{payload[0]?.payload?.name || label}</p>
      <p className="text-muted-foreground">{payload[0]?.value} {suffix || "maids"}</p>
    </div>
  );
};

export default function Dashboard() {
  const [maids, setMaids] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchData = async () => {
      const [{ data: md }, { data: cd }] = await Promise.all([
        supabase.from("maids").select("*"),
        supabase.from("clients").select("*"),
      ]);
      setMaids(md || []);
      setClients(cd || []);
      setLoading(false);
    };
    fetchData();
  }, []);

  if (loading) return <AppLayout><div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div></AppLayout>;

  const totalMaids = maids.length;
  const activeMaids = maids.filter((m) => m.status === "active").length;
  const inactiveMaids = totalMaids - activeMaids;
  const avgCAC = totalMaids > 0 ? Math.round(maids.reduce((sum, m) => sum + (m.acquisition_cost || 0), 0) / totalMaids) : 0;

  const thisMonth = new Date();
  thisMonth.setDate(1);
  const newThisMonth = maids.filter((m) => new Date(m.created_at) >= thisMonth).length;

  const serviceCounts: Record<string, number> = {};
  maids.forEach((m) => (m.services || []).forEach((s: string) => { serviceCounts[s] = (serviceCounts[s] || 0) + 1; }));
  const serviceData = Object.entries(serviceCounts).map(([key, count]) => ({
    name: SERVICE_LABELS[key as ServiceType] || key, value: count, serviceKey: key,
  }));

  const workTypeCounts: Record<string, number> = { full_time: 0, part_time: 0, live_in: 0 };
  maids.forEach((m) => { if (workTypeCounts[m.work_type] !== undefined) workTypeCounts[m.work_type]++; });
  const workTypeData = [
    { name: "Full Time", value: workTypeCounts.full_time },
    { name: "Part Time", value: workTypeCounts.part_time },
    { name: "Live In", value: workTypeCounts.live_in },
  ];

  const hoursCounts: Record<string, number> = {};
  maids.forEach((m) => { hoursCounts[m.work_hours] = (hoursCounts[m.work_hours] || 0) + 1; });
  const hoursData = ["8", "10", "12", "24"].map((h) => ({ name: `${h} hrs`, value: hoursCounts[h] || 0 }));

  const locCounts: Record<string, number> = {};
  maids.forEach((m) => {
    const areas = (m.work_area || "").split(",").map((a: string) => a.trim()).filter(Boolean);
    areas.forEach((a: string) => { locCounts[a] = (locCounts[a] || 0) + 1; });
  });
  const locationData = Object.entries(locCounts).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([name, value]) => ({ name, value }));

  const sourceCounts: Record<string, number> = {};
  maids.forEach((m) => { sourceCounts[m.lead_source] = (sourceCounts[m.lead_source] || 0) + 1; });
  const sourceLabels: Record<string, string> = {
    whatsapp_ad: "WhatsApp Ad", facebook_ad: "Facebook Ad",
    referral: "Referral", walk_in: "Walk-in", phone_call: "Phone Call", other: "Other",
  };
  const sourceData = Object.entries(sourceCounts).map(([key, value]) => ({ name: sourceLabels[key] || key, value }));

  const topMaids = [...maids].sort((a, b) => (b.times_hired || 0) - (a.times_hired || 0)).slice(0, 5);

  const handleChartClick = (filterKey: string, filterValue: string) => {
    navigate(`/maids?filter=${filterKey}&value=${encodeURIComponent(filterValue)}`);
  };

  const serviceChartConfig = Object.fromEntries(
    serviceData.map((d, i) => [d.name, { label: d.name, color: CHART_COLORS[i % CHART_COLORS.length] }])
  );

  return (
    <AppLayout>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-bold text-foreground">Dashboard</h2>
        <Button variant="outline" size="sm" onClick={() => { exportAllToExcel(maids as any, clients as any); logActivity("data_exported", "Exported all data from Dashboard"); }}>
          <Download className="mr-1 h-3 w-3" /> Export All
        </Button>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard label="Total Maids" value={totalMaids} icon={Users} />
        <StatCard label="Active" value={activeMaids} icon={UserCheck} />
        <StatCard label="Inactive" value={inactiveMaids} icon={UserX} />
        <StatCard label="New This Month" value={newThisMonth} icon={UserPlus} />
        <StatCard label="Avg CAC" value={`₹${avgCAC}`} icon={IndianRupee} />
      </div>

      {totalMaids === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-muted-foreground">No data yet. Register your first maid to see analytics.</p>
            <Link to="/register"><Button className="mt-3">Register Maid</Button></Link>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="mb-6 grid gap-4 md:grid-cols-2">
            {/* Service Type Pie */}
            <Card className="overflow-hidden">
              <CardHeader className="pb-2"><CardTitle className="text-sm">By Service Type</CardTitle></CardHeader>
              <CardContent className="p-4">
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={serviceData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={80}
                        label={({ name, value }) => `${name}: ${value}`}
                        labelLine={{ strokeWidth: 1 }}
                        style={{ fontSize: "10px" }}
                        cursor="pointer"
                        onClick={(entry) => handleChartClick("service", entry.serviceKey)}
                      >
                        {serviceData.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                      </Pie>
                      <Tooltip content={<CustomTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Work Type & Hours */}
            <Card className="overflow-hidden">
              <CardHeader className="pb-2"><CardTitle className="text-sm">Work Type & Hours</CardTitle></CardHeader>
              <CardContent className="p-4">
                <div className="mb-4 flex gap-4 flex-wrap">
                  {workTypeData.map((d) => (
                    <div key={d.name} className="text-center cursor-pointer hover:opacity-80" onClick={() => handleChartClick("work_type", d.name.toLowerCase().replace(" ", "_"))}>
                      <p className="text-2xl font-bold text-primary">{d.value}</p>
                      <p className="text-xs text-muted-foreground">{d.name}</p>
                    </div>
                  ))}
                </div>
                <div className="h-[140px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={hoursData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                      <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={11} />
                      <YAxis hide />
                      <Bar dataKey="value" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} cursor="pointer" />
                      <Tooltip content={<CustomTooltip suffix="maids" />} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Top Locations */}
            <Card className="overflow-hidden">
              <CardHeader className="pb-2"><CardTitle className="text-sm">Top Locations</CardTitle></CardHeader>
              <CardContent className="p-4">
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={locationData} layout="vertical" margin={{ top: 5, right: 15, left: 5, bottom: 5 }}>
                      <XAxis type="number" hide />
                      <YAxis type="category" dataKey="name" tickLine={false} axisLine={false} fontSize={11} width={80} />
                      <Bar
                        dataKey="value"
                        fill="hsl(var(--secondary))"
                        radius={[0, 4, 4, 0]}
                        cursor="pointer"
                        onClick={(entry) => handleChartClick("location", entry.name)}
                      />
                      <Tooltip content={<CustomTooltip />} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Lead Sources */}
            <Card className="overflow-hidden">
              <CardHeader className="pb-2"><CardTitle className="text-sm">Lead Sources & CAC</CardTitle></CardHeader>
              <CardContent className="p-4">
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={sourceData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={40}
                        outerRadius={80}
                        label={({ name, value }) => `${name}: ${value}`}
                        labelLine={{ strokeWidth: 1 }}
                        style={{ fontSize: "10px" }}
                      >
                        {sourceData.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                      </Pie>
                      <Tooltip content={<CustomTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card className="mb-6">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm"><TrendingUp className="h-4 w-4" /> Top Performing Maids</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {topMaids.map((maid, i) => (
                  <Link key={maid.id} to={`/maid/${maid.id}`} className="block">
                    <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/30 p-3 hover:bg-muted/50 transition-colors">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">#{i + 1}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{maid.name}</p>
                        <p className="text-xs text-muted-foreground truncate">{(maid.services || []).map((s: string) => SERVICE_LABELS[s as ServiceType]).join(", ")}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-bold text-secondary">{maid.times_hired || 0} hired</p>
                        <p className="text-[10px] text-muted-foreground">{maid.times_shared || 0} shared · {maid.times_shortlisted || 0} shortlisted</p>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Recent Registrations</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-2">
                {maids.slice(0, 10).map((maid) => (
                  <Link key={maid.id} to={`/maid/${maid.id}`} className="block">
                    <div className="flex items-center justify-between border-b border-border py-2 last:border-0 hover:bg-muted/30 px-2 rounded transition-colors">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-foreground truncate">{maid.name}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {(maid.work_area || "").split(",").slice(0, 3).map((a: string) => a.trim()).join(", ")} · {(maid.services || []).map((s: string) => SERVICE_LABELS[s as ServiceType]).join(", ")}
                        </p>
                      </div>
                      <span className="text-xs text-muted-foreground shrink-0 ml-2">{new Date(maid.created_at).toLocaleDateString()}</span>
                    </div>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </AppLayout>
  );
}
