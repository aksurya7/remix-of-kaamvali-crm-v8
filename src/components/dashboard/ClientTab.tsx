import StatCard from "./StatCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { UserPlus, Users, ThumbsUp, XCircle } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, Cell } from "recharts";
import { useNavigate } from "react-router-dom";

const COLORS = [
  "hsl(24, 95%, 53%)", "hsl(210, 70%, 55%)", "hsl(280, 60%, 55%)",
  "hsl(145, 63%, 42%)", "hsl(340, 65%, 55%)", "hsl(50, 80%, 50%)",
];

interface Props {
  newClients: number;
  inPipeline: number;
  hired: number;
  lost: number;
  pipelineDistribution: { name: string; value: number }[];
}

export default function ClientTab(p: Props) {
  const navigate = useNavigate();

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="New Clients" value={p.newClients} icon={UserPlus} explorerLink="/explorer?tab=clients" />
        <StatCard label="In Pipeline" value={p.inPipeline} icon={Users} explorerLink="/explorer?tab=requirements" />
        <StatCard label="Hired" value={p.hired} icon={ThumbsUp} explorerLink="/explorer?tab=requirements&pipeline=Hired" />
        <StatCard label="Lost" value={p.lost} icon={XCircle} explorerLink="/explorer?tab=requirements&pipeline=Lost" />
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Pipeline Stage Distribution</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={p.pipelineDistribution} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={11} />
                <YAxis hide />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    return (
                      <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-md">
                        <p className="font-medium">{payload[0]?.payload?.name}</p>
                        <p className="text-muted-foreground">{payload[0]?.value} requirements</p>
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey="value"
                  radius={[4, 4, 0, 0]}
                  cursor="pointer"
                  onClick={(data) => navigate(`/explorer?tab=requirements&pipeline=${data.name}`)}
                >
                  {p.pipelineDistribution.map((_, i) => (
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
