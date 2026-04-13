import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, FileText } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Link } from "react-router-dom";

const STATUS_COLORS: Record<string, string> = {
  active: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  completed: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  cancelled: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
};

interface Props {
  clientId: string;
}

export default function ContractsList({ clientId }: Props) {
  const [contracts, setContracts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchContracts = async () => {
    const { data } = await supabase
      .from("contracts")
      .select("*")
      .eq("client_id", clientId)
      .order("created_at", { ascending: false });

    if (data && data.length > 0) {
      const maidIds = [...new Set(data.map(c => c.maid_id))];
      const { data: maids } = await supabase.from("maids").select("id, name, maid_id").in("id", maidIds);
      const maidMap = Object.fromEntries((maids || []).map(m => [m.id, m]));
      setContracts(data.map(c => ({ ...c, maid: maidMap[c.maid_id] })));
    } else {
      setContracts([]);
    }
    setLoading(false);
  };

  useEffect(() => { fetchContracts(); }, [clientId]);

  const updateStatus = async (id: string, status: string) => {
    await supabase.from("contracts").update({ status } as any).eq("id", id);
    toast({ title: `Contract ${status}` });
    fetchContracts();
  };

  const getDaysLeft = (endDate: string | null) => {
    if (!endDate) return null;
    return Math.max(0, Math.ceil((new Date(endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)));
  };

  if (loading) return <div className="flex justify-center py-3"><Loader2 className="h-4 w-4 animate-spin text-primary" /></div>;

  const active = contracts.filter(c => c.status === "active");
  const past = contracts.filter(c => c.status !== "active");

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-primary flex items-center gap-2">
        <FileText className="h-4 w-4" /> Contracts
      </h3>

      {contracts.length === 0 && (
        <p className="text-xs text-muted-foreground text-center py-3">No contracts yet.</p>
      )}

      {active.length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] font-semibold text-muted-foreground uppercase">Active</p>
          {active.map(c => <ContractCard key={c.id} contract={c} getDaysLeft={getDaysLeft} onStatusChange={updateStatus} />)}
        </div>
      )}

      {past.length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] font-semibold text-muted-foreground uppercase">Past</p>
          {past.map(c => <ContractCard key={c.id} contract={c} getDaysLeft={getDaysLeft} onStatusChange={updateStatus} />)}
        </div>
      )}
    </div>
  );
}

function ContractCard({ contract: c, getDaysLeft, onStatusChange }: { contract: any; getDaysLeft: (d: string | null) => number | null; onStatusChange: (id: string, s: string) => void }) {
  const daysLeft = getDaysLeft(c.end_date);

  return (
    <div className="rounded-md border p-3 space-y-2">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <Link to={`/maid/${c.maid_id}`} className="text-sm font-medium text-primary hover:underline">
            {c.maid?.name || "Maid"}
          </Link>
          {c.maid?.maid_id && <Badge variant="outline" className="text-[9px] font-mono">{c.maid.maid_id}</Badge>}
          <Badge className={`text-[9px] ${STATUS_COLORS[c.status] || ""}`}>{c.status}</Badge>
        </div>
        {c.status === "active" && (
          <Select value={c.status} onValueChange={v => onStatusChange(c.id, v)}>
            <SelectTrigger className="h-6 w-[100px] text-[10px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
        <div>
          <p className="text-[10px] text-muted-foreground">Duration</p>
          <p className="font-medium">{c.custom_duration || `${c.contract_duration_months} months`}</p>
        </div>
        {c.start_date && (
          <div>
            <p className="text-[10px] text-muted-foreground">Start</p>
            <p className="font-medium">{new Date(c.start_date).toLocaleDateString()}</p>
          </div>
        )}
        {daysLeft !== null && (
          <div>
            <p className="text-[10px] text-muted-foreground">Days Left</p>
            <p className={`font-bold ${daysLeft <= 7 ? "text-destructive" : daysLeft <= 30 ? "text-yellow-600" : "text-green-600"}`}>
              {daysLeft}
            </p>
          </div>
        )}
        <div>
          <p className="text-[10px] text-muted-foreground">Fee</p>
          <p className="font-medium">{c.fee_type?.replace(/_/g, " ")} {c.total_fee > 0 ? `• ₹${c.total_fee.toLocaleString()}` : ""}</p>
        </div>
        <div>
          <p className="text-[10px] text-muted-foreground">Fee Received</p>
          <p className="font-medium">{c.fee_received ? "✅ Yes" : "❌ No"}</p>
        </div>
        <div>
          <p className="text-[10px] text-muted-foreground">Trial</p>
          <p className="font-medium">{c.trial_days} days {c.trial_completed ? "✅" : "⏳"}</p>
        </div>
        <div>
          <p className="text-[10px] text-muted-foreground">Replacements</p>
          <p className="font-medium">{c.replacements_used || 0}/{c.replacements_allowed}</p>
        </div>
        {c.advance_taken && (
          <div>
            <p className="text-[10px] text-muted-foreground">Advance</p>
            <p className="font-medium">₹{c.advance_amount?.toLocaleString()}</p>
          </div>
        )}
      </div>

      {c.custom_terms && (
        <div className="bg-muted/50 rounded p-2">
          <p className="text-[10px] font-semibold text-muted-foreground">📋 Terms</p>
          <p className="text-[10px] text-foreground">{c.custom_terms}</p>
        </div>
      )}
    </div>
  );
}
