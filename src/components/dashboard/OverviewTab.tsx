import StatCard from "./StatCard";
import { Users, UserCheck, IndianRupee, ThumbsDown, ThumbsUp, XCircle, Wallet, AlertCircle, ClipboardList, RefreshCw } from "lucide-react";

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
  totalCollected: number;
  pendingPayments: number;
  pendingTasks?: number;
  openReplacements?: number;
}

export default function OverviewTab(p: Props) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard label="Total Clients" value={p.totalClients} icon={Users} explorerLink="/explorer?tab=clients" />
        <StatCard label="Active Clients" value={p.activeClients} icon={UserCheck} explorerLink="/explorer?tab=clients&pipeline=fresh" />
        <StatCard label="Total Maids" value={p.totalMaids} icon={Users} explorerLink="/explorer?tab=maids" />
        <StatCard label="Active Maids" value={p.activeMaids} icon={UserCheck} explorerLink="/explorer?tab=maids" />
        <StatCard label="Pending Tasks" value={p.pendingTasks ?? 0} icon={ClipboardList} explorerLink="/tasks" />
        <StatCard label="Open Replacements" value={p.openReplacements ?? 0} icon={RefreshCw} explorerLink="/replacements" />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <StatCard label="Total Revenue" value={`₹${p.totalRevenue.toLocaleString()}`} icon={IndianRupee} explorerLink="/explorer?tab=contracts" />
        <StatCard label="Range Revenue" value={`₹${p.rangeRevenue.toLocaleString()}`} icon={IndianRupee} explorerLink="/explorer?tab=contracts" />
        <StatCard label="Collected" value={`₹${p.totalCollected.toLocaleString()}`} icon={Wallet} explorerLink="/explorer?tab=contracts" />
        <StatCard label="Pending" value={`₹${Math.max(0, p.pendingPayments).toLocaleString()}`} icon={AlertCircle} explorerLink="/explorer?tab=contracts" />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatCard label="Total Hired" value={p.totalHired} icon={ThumbsUp} explorerLink="/explorer?tab=requirements&pipeline=Hired" />
        <StatCard label="Total Rejected" value={p.totalRejected} icon={ThumbsDown} explorerLink="/explorer?tab=requirements" />
        <StatCard label="Total Lost" value={p.totalLost} icon={XCircle} explorerLink="/explorer?tab=requirements&pipeline=Lost" />
      </div>
    </div>
  );
}
