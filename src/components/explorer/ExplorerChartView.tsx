import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";

const COLORS = [
  "hsl(var(--primary))",
  "hsl(var(--secondary))",
  "hsl(220, 70%, 55%)",
  "hsl(160, 60%, 45%)",
  "hsl(340, 65%, 50%)",
  "hsl(45, 80%, 50%)",
  "hsl(280, 60%, 55%)",
  "hsl(10, 70%, 50%)",
];

interface Props {
  tab: string;
  clients: any[];
  maids: any[];
  requirements: any[];
  contracts: any[];
  labelMap: Record<string, string>;
  pipelineStages: string[];
}

export default function ExplorerChartView({ tab, clients, maids, requirements, contracts, labelMap, pipelineStages }: Props) {
  const pipelineData = useMemo(() => {
    const counts: Record<string, number> = {};
    pipelineStages.forEach((s) => (counts[s] = 0));
    if (tab === "clients") {
      requirements.forEach((r) => {
        const stage = r.pipeline_stage || "Fresh";
        counts[stage] = (counts[stage] || 0) + 1;
      });
    }
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [tab, requirements, pipelineStages]);

  const serviceData = useMemo(() => {
    const counts: Record<string, number> = {};
    const source = tab === "maids" ? maids : tab === "requirements" ? requirements : clients;
    source.forEach((item) => {
      const services = item.services || item.services_needed || (item.service_type ? [item.service_type] : []);
      (Array.isArray(services) ? services : [services]).forEach((s: string) => {
        const label = labelMap[s] || s;
        counts[label] = (counts[label] || 0) + 1;
      });
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [tab, clients, maids, requirements, labelMap]);

  const contractStatusData = useMemo(() => {
    const counts: Record<string, number> = {};
    contracts.forEach((c) => {
      const s = c.status || "active";
      counts[s] = (counts[s] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [contracts]);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {/* Pipeline Distribution */}
      {(tab === "clients" || tab === "requirements") && pipelineData.some((d) => d.value > 0) && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Pipeline Distribution</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={pipelineData}>
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="value" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Service Demand */}
      {serviceData.length > 0 && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Service Demand</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie data={serviceData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                  {serviceData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Contract status (contracts tab) */}
      {tab === "contracts" && contractStatusData.length > 0 && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Contract Status</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie data={contractStatusData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                  {contractStatusData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
