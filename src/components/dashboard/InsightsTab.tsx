import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, Cell } from "recharts";
import { useNavigate } from "react-router-dom";

const COLORS = [
  "hsl(24, 95%, 53%)", "hsl(145, 63%, 42%)", "hsl(210, 70%, 55%)",
  "hsl(280, 60%, 55%)", "hsl(340, 65%, 55%)", "hsl(50, 80%, 50%)",
];

interface Props {
  serviceDemand: { name: string; value: number }[];
  locationDemand: { name: string; value: number }[];
  serviceLabelToKey: Record<string, string>;
}

export default function InsightsTab(p: Props) {
  const navigate = useNavigate();

  const tip = ({ active, payload }: any) => {
    if (!active || !payload?.length) return null;
    return (
      <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-md">
        <p className="font-medium">{payload[0]?.payload?.name}</p>
        <p className="text-muted-foreground">{payload[0]?.value} requirements</p>
      </div>
    );
  };

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Most Demanded Services</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={p.serviceDemand} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={10} interval={0} angle={-20} textAnchor="end" height={50} />
                <YAxis hide />
                <Tooltip content={tip} />
                <Bar
                  dataKey="value"
                  radius={[4, 4, 0, 0]}
                  cursor="pointer"
                  onClick={(data) => {
                    const key = p.serviceLabelToKey[data.name] || "";
                    if (key) navigate(`/explorer?tab=requirements&service=${key}`);
                  }}
                >
                  {p.serviceDemand.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Most Demanded Locations</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={p.locationDemand} layout="vertical" margin={{ top: 5, right: 15, left: 5, bottom: 5 }}>
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="name" tickLine={false} axisLine={false} fontSize={11} width={90} />
                <Tooltip content={tip} />
                <Bar
                  dataKey="value"
                  radius={[0, 4, 4, 0]}
                  cursor="pointer"
                  onClick={(data) => navigate(`/explorer?tab=requirements&location=${data.name}`)}
                >
                  {p.locationDemand.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
