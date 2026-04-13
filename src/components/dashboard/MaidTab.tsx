import StatCard from "./StatCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, UserCheck, UserMinus, CheckCircle } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, PieChart, Pie, Cell } from "recharts";

const COLORS = [
  "hsl(24, 95%, 53%)", "hsl(145, 63%, 42%)", "hsl(210, 70%, 55%)",
  "hsl(280, 60%, 55%)", "hsl(340, 65%, 55%)", "hsl(50, 80%, 50%)",
  "hsl(180, 50%, 45%)",
];

interface Props {
  totalMaids: number;
  activeMaids: number;
  assignedMaids: number;
  availableMaids: number;
  serviceData: { name: string; value: number }[];
  locationData: { name: string; value: number }[];
}

export default function MaidTab(p: Props) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Total Maids" value={p.totalMaids} icon={Users} />
        <StatCard label="Active" value={p.activeMaids} icon={UserCheck} />
        <StatCard label="Assigned" value={p.assignedMaids} icon={CheckCircle} />
        <StatCard label="Available" value={p.availableMaids} icon={UserMinus} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Most Requested Services</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={p.serviceData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label={({ name, value }) => `${name}: ${value}`}
                    labelLine={{ strokeWidth: 1 }}
                    style={{ fontSize: "10px" }}
                  >
                    {p.serviceData.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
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
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Location-wise Maid Availability</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={p.locationData} layout="vertical" margin={{ top: 5, right: 15, left: 5, bottom: 5 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" tickLine={false} axisLine={false} fontSize={11} width={80} />
                  <Bar dataKey="value" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      return (
                        <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-md">
                          <p className="font-medium">{payload[0]?.payload?.name}</p>
                          <p className="text-muted-foreground">{payload[0]?.value} maids</p>
                        </div>
                      );
                    }}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
