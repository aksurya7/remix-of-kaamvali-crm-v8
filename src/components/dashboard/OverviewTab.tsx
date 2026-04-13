import StatCard from "./StatCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, UserCheck, IndianRupee, ThumbsDown, ThumbsUp, XCircle } from "lucide-react";

interface Props {
  totalClients: number;
  activeClients: number;
  totalMaids: number;
  activeMaids: number;
  totalRevenue: number;
  rangeRevenue: number;
  totalHired: number;
  totalRejected: number;
  totalLost: number;
}

export default function OverviewTab(p: Props) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <StatCard label="Total Clients" value={p.totalClients} icon={Users} />
        <StatCard label="Active Clients" value={p.activeClients} icon={UserCheck} />
        <StatCard label="Total Maids" value={p.totalMaids} icon={Users} />
        <StatCard label="Active Maids" value={p.activeMaids} icon={UserCheck} />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard label="Total Revenue" value={`₹${p.totalRevenue.toLocaleString()}`} icon={IndianRupee} />
        <StatCard label="Range Revenue" value={`₹${p.rangeRevenue.toLocaleString()}`} icon={IndianRupee} />
        <StatCard label="Total Hired" value={p.totalHired} icon={ThumbsUp} />
        <StatCard label="Total Rejected" value={p.totalRejected} icon={ThumbsDown} />
        <StatCard label="Total Lost" value={p.totalLost} icon={XCircle} />
      </div>
    </div>
  );
}
