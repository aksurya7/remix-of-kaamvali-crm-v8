// Phase B — Canonical inline-edit Contract profile.
// All edits route through editEngine + EditReasonDialog and write to change_logs.
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, FileText, Loader2, Download, History } from "lucide-react";
import AppLayout from "@/components/layout/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import SectionEditor from "@/components/edit/SectionEditor";
import ChangeLogPanel from "@/components/ChangeLogPanel";
import { generateContractPdf } from "@/lib/contractPdf";

const SELECT_CLAUSE =
  "*, client:clients(id, client_name, phone, location), maid:maids(id, name, phone, work_area), requirement:client_requirements(id, service_type, work_type, hours_needed)";

const STATUS_COLORS: Record<string, string> = {
  active: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  completed: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  cancelled: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  replaced: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
};

export default function ContractProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [contract, setContract] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("contracts").select(SELECT_CLAUSE).eq("id", id!).maybeSingle();
      setContract(data);
      setLoading(false);
    })();
  }, [id]);

  if (loading) {
    return (
      <AppLayout>
        <div className="flex justify-center py-8">
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
        </div>
      </AppLayout>
    );
  }

  if (!contract) {
    return (
      <AppLayout>
        <div className="flex flex-col items-center justify-center py-16">
          <p className="text-sm text-muted-foreground">Contract not found</p>
          <Link to="/contracts">
            <Button variant="outline" size="sm" className="mt-3">Back to Contracts</Button>
          </Link>
        </div>
      </AppLayout>
    );
  }

  const downloadPdf = () => {
    const pdf = generateContractPdf({
      clientName: contract.client?.client_name || "—",
      maidName: contract.maid?.name || "—",
      service: contract.requirement?.service_type || "—",
      workType: contract.requirement?.work_type?.replace(/_/g, " ") || "—",
      duration: contract.custom_duration || `${contract.contract_duration_months} months`,
      startDate: contract.start_date ? new Date(contract.start_date).toLocaleDateString("en-IN") : "—",
      endDate: contract.end_date ? new Date(contract.end_date).toLocaleDateString("en-IN") : "—",
      feeType: contract.fee_type || "—",
      totalFee: contract.total_fee || 0,
      feeReceived: contract.fee_received || false,
      advanceTaken: contract.advance_taken || false,
      advanceAmount: contract.advance_amount || 0,
      replacementsAllowed: contract.replacements_allowed || 3,
      trialDays: contract.trial_days || 2,
      customTerms: contract.custom_terms,
      paymentMode: contract.payment_mode,
      transactionId: contract.transaction_id,
    });
    pdf.save(`contract_${contract.client?.client_name || "contract"}.pdf`);
  };

  return (
    <AppLayout>
      <div className="max-w-full">
        {/* Top bar */}
        <div className="mb-2 flex items-center gap-1.5 flex-wrap">
          <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => navigate("/contracts")}>
            <ArrowLeft className="mr-1 h-3 w-3" /> Back
          </Button>
          <div className="flex-1" />
          <Button size="sm" variant={showHistory ? "default" : "outline"} className="h-7 px-2 text-xs" onClick={() => setShowHistory((s) => !s)}>
            <History className="mr-1 h-3 w-3" /> History
          </Button>
          <Button size="sm" className="h-7 px-2 text-xs" onClick={downloadPdf}>
            <Download className="mr-1 h-3 w-3" /> PDF
          </Button>
        </div>

        {/* Header card — matches Maid/Client hero look */}
        <Card className="mb-3 overflow-hidden">
          <div className="bg-gradient-to-r from-primary/10 to-primary/5 px-5 py-5">
            <div className="flex gap-4">
              <div className="h-20 w-20 shrink-0 rounded-xl bg-primary/20 flex items-center justify-center text-primary">
                <FileText className="h-9 w-9" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-xl font-bold text-foreground leading-tight">
                    {contract.client?.client_name || "—"} <span className="text-muted-foreground">↔</span> {contract.maid?.name || "—"}
                  </h1>
                  <Badge className={`text-[10px] h-5 ${STATUS_COLORS[contract.status] || ""}`}>{contract.status}</Badge>
                  {contract.fee_received && (
                    <Badge className="bg-green-100 text-[10px] h-5 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                      ✓ Paid
                    </Badge>
                  )}
                </div>
                {contract.requirement?.service_type && (
                  <p className="mt-1 text-sm text-muted-foreground">{contract.requirement.service_type}</p>
                )}
                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  {contract.client_id && (
                    <Link to={`/client/${contract.client_id}`} className="hover:text-primary underline text-foreground">
                      View Client
                    </Link>
                  )}
                  {contract.maid_id && (
                    <Link to={`/maid/${contract.maid_id}`} className="hover:text-primary underline text-foreground">
                      View Maid
                    </Link>
                  )}
                  {contract.start_date && <span className="text-foreground">Start: {new Date(contract.start_date).toLocaleDateString()}</span>}
                  {contract.end_date && <span className="text-foreground">End: {new Date(contract.end_date).toLocaleDateString()}</span>}
                  {contract.total_fee > 0 && <span className="text-foreground">₹{contract.total_fee.toLocaleString()}</span>}
                </div>
              </div>
            </div>
          </div>
        </Card>


        {/* Inline-editable sections */}
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-2">
          <SectionEditor entity="contract" sectionKey="terms" recordId={contract.id} record={contract} onSaved={(next) => setContract({ ...contract, ...next })} />
          <SectionEditor entity="contract" sectionKey="financial" recordId={contract.id} record={contract} onSaved={(next) => setContract({ ...contract, ...next })} />
          <SectionEditor entity="contract" sectionKey="replacement" recordId={contract.id} record={contract} onSaved={(next) => setContract({ ...contract, ...next })} />
        </div>

        {/* History at very bottom, paginated. */}
        {showHistory && (
          <div className="mt-4 pb-6">
            <ChangeLogPanel entityType="contract" entityId={contract.id} title="Contract Change History" />
          </div>
        )}
      </div>
    </AppLayout>
  );
}
