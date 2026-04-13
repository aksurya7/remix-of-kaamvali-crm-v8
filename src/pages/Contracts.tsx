import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Search, FileText, Eye, Download } from "lucide-react";
import { useServiceCategories } from "@/hooks/useServiceCategories";
import { generateContractPdf } from "@/lib/contractPdf";

const STATUS_COLORS: Record<string, string> = {
  active: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  completed: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  cancelled: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
};

export default function Contracts() {
  const [contracts, setContracts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [expiryFilter, setExpiryFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const { labelMap } = useServiceCategories();

  useEffect(() => {
    const fetch = async () => {
      const { data } = await supabase.from("contracts").select("*").order("created_at", { ascending: false });
      if (!data) { setLoading(false); return; }

      const now = new Date();
      for (const c of data) {
        if (c.status === "active" && c.end_date && new Date(c.end_date) < now) {
          await supabase.from("contracts").update({ status: "completed" } as any).eq("id", c.id);
          c.status = "completed";
        }
      }

      const clientIds = [...new Set(data.map(c => c.client_id))];
      const maidIds = [...new Set(data.map(c => c.maid_id))];
      const reqIds = [...new Set(data.map(c => c.requirement_id).filter(Boolean))];

      const [{ data: clients }, { data: maids }] = await Promise.all([
        supabase.from("clients").select("id, client_name, phone, location").in("id", clientIds),
        supabase.from("maids").select("id, name, phone, work_area").in("id", maidIds),
      ]);
      let reqData: any[] = [];
      if (reqIds.length > 0) {
        const { data } = await supabase.from("client_requirements").select("id, service_type, work_type, hours_needed").in("id", reqIds);
        reqData = data || [];
      }

      const clientMap = Object.fromEntries((clients || []).map((c: any) => [c.id, c]));
      const maidMap = Object.fromEntries((maids || []).map((m: any) => [m.id, m]));
      const reqMap = Object.fromEntries(reqData.map((r: any) => [r.id, r]));

      setContracts(data.map(c => ({
        ...c,
        client: clientMap[c.client_id],
        maid: maidMap[c.maid_id],
        requirement: reqMap[c.requirement_id] || null,
      })));
      setLoading(false);
    };
    fetch();
  }, []);

  const getDaysLeft = (endDate: string | null) => {
    if (!endDate) return null;
    return Math.ceil((new Date(endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  };

  const now = new Date();
  const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const thisMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const nextMonthStart = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const nextMonthEnd = new Date(now.getFullYear(), now.getMonth() + 2, 0);

  const filtered = contracts.filter(c => {
    if (statusFilter !== "all" && c.status !== statusFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      const clientName = c.client?.client_name?.toLowerCase() || "";
      const maidName = c.maid?.name?.toLowerCase() || "";
      if (!clientName.includes(q) && !maidName.includes(q)) return false;
    }
    // Expiry filter
    if (expiryFilter !== "all") {
      const endDate = c.end_date ? new Date(c.end_date) : null;
      if (!endDate) return false;
      const days = getDaysLeft(c.end_date);
      if (expiryFilter === "expired" && (days === null || days > 0)) return false;
      if (expiryFilter === "7days" && (days === null || days < 0 || days > 7)) return false;
      if (expiryFilter === "30days" && (days === null || days < 0 || days > 30)) return false;
      if (expiryFilter === "this_month" && (endDate < thisMonthStart || endDate > thisMonthEnd)) return false;
      if (expiryFilter === "next_month" && (endDate < nextMonthStart || endDate > nextMonthEnd)) return false;
      if (expiryFilter === "renewal_pending" && c.status !== "completed" && (days === null || days > 0)) return false;
    }
    // Date range
    if (dateFrom && c.start_date && new Date(c.start_date) < new Date(dateFrom)) return false;
    if (dateTo && c.start_date && new Date(c.start_date) > new Date(dateTo)) return false;
    return true;
  });

  return (
    <AppLayout>
      <div className="mx-auto max-w-4xl">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <h1 className="text-xl font-bold flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" /> Contracts
          </h1>
          <p className="text-xs text-muted-foreground">{filtered.length} contracts</p>
        </div>

        <div className="flex gap-2 mb-3 flex-wrap">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input className="pl-9 h-9 text-sm" placeholder="Search client or maid..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[120px] h-9 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
          <Select value={expiryFilter} onValueChange={setExpiryFilter}>
            <SelectTrigger className="w-[150px] h-9 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Expiry</SelectItem>
              <SelectItem value="7days">Expiring in 7 days</SelectItem>
              <SelectItem value="30days">Expiring in 30 days</SelectItem>
              <SelectItem value="this_month">This Month</SelectItem>
              <SelectItem value="next_month">Next Month</SelectItem>
              <SelectItem value="expired">Expired</SelectItem>
              <SelectItem value="renewal_pending">Renewal Pending</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Date range row */}
        <div className="flex gap-2 mb-4 flex-wrap items-center">
          <span className="text-xs text-muted-foreground">Date Range:</span>
          <Input type="date" className="h-8 text-xs w-[140px]" value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
          <span className="text-xs text-muted-foreground">to</span>
          <Input type="date" className="h-8 text-xs w-[140px]" value={dateTo} onChange={e => setDateTo(e.target.value)} />
          {(dateFrom || dateTo) && (
            <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => { setDateFrom(""); setDateTo(""); }}>Clear</Button>
          )}
        </div>

        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground text-sm">No contracts found.</div>
        ) : (
          <div className="space-y-2">
            {filtered.map(c => {
              const daysLeft = getDaysLeft(c.end_date);
              const svcLabel = c.requirement ? (labelMap[c.requirement.service_type] || c.requirement.service_type) : null;
              return (
                <Card key={c.id}>
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-medium">{c.client?.client_name || "—"}</span>
                          <span className="text-xs text-muted-foreground">↔</span>
                          <span className="text-sm font-medium">{c.maid?.name || "—"}</span>
                          <Badge className={`text-[9px] ${STATUS_COLORS[c.status] || ""}`}>{c.status}</Badge>
                          {daysLeft !== null && daysLeft > 0 && daysLeft <= 30 && (
                            <Badge className="text-[9px] bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400">⚠️ Expiring Soon</Badge>
                          )}
                          {(c.status === "completed" || (daysLeft !== null && daysLeft <= 0)) && (
                            <Badge className="text-[9px] bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400">🔄 Renewal Pending</Badge>
                          )}
                          {svcLabel && <Badge variant="outline" className="text-[9px]">{svcLabel}</Badge>}
                        </div>
                        <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground flex-wrap">
                          <span>{c.custom_duration || `${c.contract_duration_months}mo`}</span>
                          {c.start_date && <span>Start: {new Date(c.start_date).toLocaleDateString()}</span>}
                          {c.end_date && <span>End: {new Date(c.end_date).toLocaleDateString()}</span>}
                          {daysLeft !== null && (
                            <span className={`font-semibold ${daysLeft <= 0 ? "text-destructive" : daysLeft <= 7 ? "text-destructive" : daysLeft <= 30 ? "text-yellow-600" : "text-green-600"}`}>
                              {daysLeft <= 0 ? "Expired" : `${daysLeft} days left`}
                            </span>
                          )}
                          {c.fee_type && <span>Fee: {c.fee_type.replace(/_/g, " ")}</span>}
                          {c.total_fee > 0 && <span>₹{c.total_fee.toLocaleString()}</span>}
                          {c.payment_mode && <span>via {c.payment_mode}</span>}
                        </div>
                        {c.status === "cancelled" && c.cancel_reason && (
                          <p className="text-[10px] text-destructive mt-1">Reason: {c.cancel_reason}</p>
                        )}
                      </div>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7" title="Download PDF"
                          onClick={() => {
                            const pdf = generateContractPdf({
                              clientName: c.client?.client_name || "—", maidName: c.maid?.name || "—",
                              service: svcLabel || "—", workType: c.requirement?.work_type?.replace(/_/g, " ") || "—",
                              duration: c.custom_duration || `${c.contract_duration_months} months`,
                              startDate: c.start_date ? new Date(c.start_date).toLocaleDateString("en-IN") : "—",
                              endDate: c.end_date ? new Date(c.end_date).toLocaleDateString("en-IN") : "—",
                              feeType: c.fee_type || "—", totalFee: c.total_fee || 0,
                              feeReceived: c.fee_received || false, advanceTaken: c.advance_taken || false,
                              advanceAmount: c.advance_amount || 0, replacementsAllowed: c.replacements_allowed || 3,
                              trialDays: c.trial_days || 2, customTerms: c.custom_terms,
                              paymentMode: c.payment_mode, transactionId: c.transaction_id,
                            });
                            pdf.save(`contract_${c.client?.client_name || "contract"}.pdf`);
                          }}>
                          <Download className="h-3.5 w-3.5" />
                        </Button>
                        <Link to={`/client/${c.client_id}`}>
                          <Button variant="ghost" size="icon" className="h-7 w-7" title="View Client"><Eye className="h-3.5 w-3.5" /></Button>
                        </Link>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
