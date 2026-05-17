// Phase C.2.3 — Contracts page: canonical stack
// Stack: contractsRegistry → useEntityList → FilterBar → DataTable
//
// Relational fields (client, maid, requirement) are pulled via PostgREST embedded
// selects (one query → no N+1). Auto-completion of expired active contracts is
// preserved but scoped to the current page only.
//
// Filters that cannot map to a single contracts column (expiry bucket, name search,
// replacement status) are declared `clientOnly` in the registry and applied as a
// post-filter layer here. No parallel filter state systems.
import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FileText, Eye, Download } from "lucide-react";
import { useServiceCategories } from "@/hooks/useServiceCategories";
import { generateContractPdf } from "@/lib/contractPdf";
import { FilterFieldConfig } from "@/components/shared/FilterBar";
import OperationalToolbar, {
  projectOperationalFilters,
  QuickFilterDef,
  SortOption,
} from "@/components/shared/OperationalToolbar";
import DataTable from "@/components/shared/DataTable";
import { useEntityList } from "@/hooks/useEntityList";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { contractsRegistry } from "@/lib/filters/registries/contractsRegistry";
import type { SavedView } from "@/hooks/useSavedViews";
import type { AppliedFilter } from "@/lib/filters/types";

const PAGE_SIZE = 50;

const SELECT_CLAUSE =
  "*, client:clients(id, client_name, phone, location), maid:maids(id, name, phone, work_area), requirement:client_requirements(id, service_type, work_type, hours_needed)";

const STATUS_COLORS: Record<string, string> = {
  active: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  completed: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  cancelled: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
};

const CONTRACT_FILTER_CONFIGS: FilterFieldConfig[] = [
  { key: "status", icon: "🔘", control: { kind: "select", options: [
      { value: "active", label: "Active" },
      { value: "completed", label: "Completed" },
      { value: "cancelled", label: "Cancelled" },
    ]}},
  { key: "expiry_bucket", label: "Expiry", icon: "⏳", control: { kind: "select", options: [
      { value: "7days",            label: "Expiring in 7 days" },
      { value: "30days",           label: "Expiring in 30 days" },
      { value: "this_month",       label: "This Month" },
      { value: "next_month",       label: "Next Month" },
      { value: "expired",          label: "Expired" },
      { value: "renewal_pending",  label: "Renewal Pending" },
    ]}},
  { key: "fee_received", label: "Fee Received", icon: "💰", control: { kind: "boolean-yesno" }},
  { key: "advance_taken", label: "Advance Taken", icon: "💵", control: { kind: "boolean-yesno" }},
  { key: "trial_completed", label: "Trial Done", icon: "✅", control: { kind: "boolean-yesno" }},
  { key: "fee_type", icon: "🧾", control: { kind: "select", options: [
      { value: "salary_based", label: "Salary Based" },
      { value: "flat",         label: "Flat" },
      { value: "custom",       label: "Custom" },
    ]}},
  { key: "payment_mode", icon: "🏦", control: { kind: "select", options: [
      { value: "cash",    label: "Cash" },
      { value: "upi",     label: "UPI" },
      { value: "bank",    label: "Bank" },
      { value: "cheque",  label: "Cheque" },
    ]}},
  { key: "template_type", label: "Template", icon: "📄", control: { kind: "select", options: [
      { value: "standard", label: "Standard" },
      { value: "custom",   label: "Custom" },
      { value: "trial",    label: "Trial" },
    ]}},
  { key: "replacement_status", label: "Replacements", icon: "🔄", control: { kind: "select", options: [
      { value: "none",       label: "None used" },
      { value: "partial",    label: "Some used" },
      { value: "exhausted",  label: "Exhausted" },
    ]}},
  { key: "start_date", label: "Start Date", icon: "📅", control: { kind: "range" } },
  { key: "end_date",   label: "End Date",   icon: "📆", control: { kind: "range" } },
  { key: "total_fee",  label: "Total Fee",  icon: "₹",  control: { kind: "range" } },
  { key: "contract_duration_months", label: "Duration (mo)", icon: "🗓️", control: { kind: "range" } },
];

const CONTRACT_QUICK_FILTERS: QuickFilterDef[] = [
  { key: "status", label: "Status", icon: "🔘", mode: "single", options: [
    { value: "active",    label: "Active",    tone: "success" },
    { value: "completed", label: "Completed", tone: "info" },
    { value: "cancelled", label: "Cancelled", tone: "danger" },
  ]},
  { key: "expiry_bucket", label: "Expiry", icon: "⏳", mode: "single", options: [
    { value: "7days",           label: "≤ 7d",          tone: "danger" },
    { value: "30days",          label: "≤ 30d",         tone: "warn" },
    { value: "this_month",      label: "This month",    tone: "info" },
    { value: "expired",         label: "Expired",       tone: "danger" },
    { value: "renewal_pending", label: "Renewal",       tone: "warn" },
  ]},
  { key: "fee_received", label: "Fee", icon: "💰", mode: "single", options: [
    { value: "yes", label: "Paid",   tone: "success" },
    { value: "no",  label: "Unpaid", tone: "warn" },
  ]},
];

const CONTRACT_SORT_OPTIONS: SortOption[] = [
  { label: "Newest first",         column: "created_at", ascending: false },
  { label: "Oldest first",         column: "created_at", ascending: true  },
  { label: "Ending soonest",       column: "end_date",   ascending: true  },
  { label: "Ending latest",        column: "end_date",   ascending: false },
  { label: "Fee: high → low",      column: "total_fee",  ascending: false },
  { label: "Fee: low → high",      column: "total_fee",  ascending: true  },
];

type ContractRow = any; // relationally-shaped row; typed loosely to avoid coupling to types.ts

function getDaysLeft(endDate?: string | null) {
  if (!endDate) return null;
  return Math.ceil((new Date(endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

/** Apply all clientOnly filters in a single pass (no duplicate iteration). */
function applyClientOnlyFilters(rows: ContractRow[], filters: AppliedFilter[], search: string): ContractRow[] {
  const expiry = filters.find((f) => f.field === "expiry_bucket")?.value as string | undefined;
  const repl   = filters.find((f) => f.field === "replacement_status")?.value as string | undefined;
  const q      = search.trim().toLowerCase();

  if (!expiry && !repl && !q) return rows;

  const now = new Date();
  const thisStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const thisEnd   = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const nextStart = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const nextEnd   = new Date(now.getFullYear(), now.getMonth() + 2, 0);

  return rows.filter((c) => {
    if (q) {
      const cn = (c.client?.client_name || "").toLowerCase();
      const mn = (c.maid?.name || "").toLowerCase();
      if (!cn.includes(q) && !mn.includes(q)) return false;
    }

    if (expiry) {
      const end = c.end_date ? new Date(c.end_date) : null;
      if (!end) return false;
      const days = getDaysLeft(c.end_date);
      if (expiry === "expired"         && (days === null || days > 0)) return false;
      if (expiry === "7days"           && (days === null || days < 0 || days > 7)) return false;
      if (expiry === "30days"          && (days === null || days < 0 || days > 30)) return false;
      if (expiry === "this_month"      && (end < thisStart || end > thisEnd)) return false;
      if (expiry === "next_month"      && (end < nextStart || end > nextEnd)) return false;
      if (expiry === "renewal_pending" && c.status !== "completed" && (days === null || days > 0)) return false;
    }

    if (repl) {
      const used = c.replacements_used ?? 0;
      const allowed = c.replacements_allowed ?? 0;
      const bucket = used === 0 ? "none" : used >= allowed ? "exhausted" : "partial";
      if (repl !== bucket) return false;
    }

    return true;
  });
}

export default function Contracts() {
  const { labelMap } = useServiceCategories();

  // Canonical list state
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 250);
  const [rawFilters, setRawFilters] = useState<AppliedFilter[]>([]);
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState<SortOption | null>(CONTRACT_SORT_OPTIONS[0]);

  // Project raw filters → server-ready
  const appliedFilters = useMemo<AppliedFilter[]>(
    () => projectOperationalFilters(CONTRACT_FILTER_CONFIGS, rawFilters),
    [rawFilters],
  );

  // Reset page on filter / search change
  useEffect(() => { setPage(0); }, [appliedFilters, debouncedSearch]);

  const list = useEntityList<ContractRow>(
    contractsRegistry,
    { filters: appliedFilters, search: "",
      sort: sort ? { column: sort.column, ascending: sort.ascending } : undefined,
      page, pageSize: PAGE_SIZE },
    { selectClause: SELECT_CLAUSE },
  );

  // Auto-complete expired active contracts on the current page (preserves prior behavior,
  // bounded to PAGE_SIZE so we don't sweep the whole table).
  useEffect(() => {
    if (list.isLoading || list.isFetching) return;
    const now = Date.now();
    const stale = list.data.filter(
      (c) => c.status === "active" && c.end_date && new Date(c.end_date).getTime() < now,
    );
    if (stale.length === 0) return;
    (async () => {
      await Promise.all(
        stale.map((c) =>
          supabase.from("contracts").update({ status: "completed" } as any).eq("id", c.id),
        ),
      );
      list.refetch();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list.data, list.isLoading, list.isFetching]);

  // Apply client-only filters + name search to the page slice
  const rows = useMemo(
    () => applyClientOnlyFilters(list.data, appliedFilters, debouncedSearch),
    [list.data, appliedFilters, debouncedSearch],
  );

  const clearAllFilters = () => {
    setRawFilters([]);
    setSearch("");
  };
  const hasActiveFilters = rawFilters.length > 0 || !!search;

  return (
    <AppLayout>
      <div className="mx-auto max-w-5xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h1 className="flex items-center gap-2 text-xl font-bold">
            <FileText className="h-5 w-5 text-primary" /> Contracts
          </h1>
        </div>

        {/* Operational Toolbar */}
        <div className="sticky top-0 z-20 -mx-1 mb-3 bg-background/95 px-1 pb-2 pt-1 backdrop-blur supports-[backdrop-filter]:bg-background/70">
          <OperationalToolbar
            registry={contractsRegistry}
            configs={CONTRACT_FILTER_CONFIGS}
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search by client or maid name…"
            filters={rawFilters}
            onFiltersChange={setRawFilters}
            quickFilters={CONTRACT_QUICK_FILTERS}
            onClearAll={clearAllFilters}
            viewsEntity="contracts"
            onApplyView={(v: SavedView) => {
              setSearch(v.search);
              setRawFilters(v.filters);
            }}
            sortOptions={CONTRACT_SORT_OPTIONS}
            currentSort={sort ? { column: sort.column, ascending: sort.ascending } : null}
            onSortChange={setSort}
          />
        </div>

        {/* Canonical DataTable */}
        <DataTable<ContractRow>
          rows={rows}
          getRowId={(c) => c.id}
          page={page}
          pageCount={list.pageCount}
          pageSize={PAGE_SIZE}
          total={list.total}
          onPageChange={setPage}
          isLoading={list.isLoading}
          isFetching={list.isFetching}
          countLabel={({ total, shown, page, pageCount }) =>
            `${total.toLocaleString()} contracts · showing ${shown} on page ${page + 1} of ${pageCount}`
          }
          emptyState={
            <>
              <p className="text-muted-foreground">No contracts match your filters.</p>
              {hasActiveFilters && (
                <Button variant="outline" className="mt-3" onClick={clearAllFilters}>
                  Clear Filters
                </Button>
              )}
            </>
          }
          renderRow={(c) => {
            const daysLeft = getDaysLeft(c.end_date);
            const svcLabel = c.requirement
              ? labelMap[c.requirement.service_type] || c.requirement.service_type
              : null;
            return (
              <Card>
                <CardContent className="p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium">{c.client?.client_name || "—"}</span>
                        <span className="text-xs text-muted-foreground">↔</span>
                        <span className="text-sm font-medium">{c.maid?.name || "—"}</span>
                        <Badge className={`text-[9px] ${STATUS_COLORS[c.status] || ""}`}>{c.status}</Badge>
                        {daysLeft !== null && daysLeft > 0 && daysLeft <= 30 && (
                          <Badge className="bg-yellow-100 text-[9px] text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400">
                            ⚠️ Expiring Soon
                          </Badge>
                        )}
                        {(c.status === "completed" || (daysLeft !== null && daysLeft <= 0)) && (
                          <Badge className="bg-purple-100 text-[9px] text-purple-700 dark:bg-purple-900/30 dark:text-purple-400">
                            🔄 Renewal Pending
                          </Badge>
                        )}
                        {svcLabel && <Badge variant="outline" className="text-[9px]">{svcLabel}</Badge>}
                        {c.fee_received && (
                          <Badge className="bg-green-100 text-[9px] text-green-700 dark:bg-green-900/30 dark:text-green-400">
                            ✓ Paid
                          </Badge>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                        <span>{c.custom_duration || `${c.contract_duration_months}mo`}</span>
                        {c.start_date && <span>Start: {new Date(c.start_date).toLocaleDateString()}</span>}
                        {c.end_date && <span>End: {new Date(c.end_date).toLocaleDateString()}</span>}
                        {daysLeft !== null && (
                          <span className={`font-semibold ${
                            daysLeft <= 0 ? "text-destructive"
                            : daysLeft <= 7 ? "text-destructive"
                            : daysLeft <= 30 ? "text-yellow-600"
                            : "text-green-600"
                          }`}>
                            {daysLeft <= 0 ? "Expired" : `${daysLeft} days left`}
                          </span>
                        )}
                        {c.fee_type && <span>Fee: {c.fee_type.replace(/_/g, " ")}</span>}
                        {c.total_fee > 0 && <span>₹{c.total_fee.toLocaleString()}</span>}
                        {c.payment_mode && <span>via {c.payment_mode}</span>}
                        {(c.replacements_used ?? 0) > 0 && (
                          <span>🔄 {c.replacements_used}/{c.replacements_allowed ?? 0}</span>
                        )}
                      </div>
                      {c.status === "cancelled" && c.cancel_reason && (
                        <p className="mt-1 text-[10px] text-destructive">Reason: {c.cancel_reason}</p>
                      )}
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        title="Download PDF"
                        onClick={() => {
                          const pdf = generateContractPdf({
                            clientName: c.client?.client_name || "—",
                            maidName: c.maid?.name || "—",
                            service: svcLabel || "—",
                            workType: c.requirement?.work_type?.replace(/_/g, " ") || "—",
                            duration: c.custom_duration || `${c.contract_duration_months} months`,
                            startDate: c.start_date ? new Date(c.start_date).toLocaleDateString("en-IN") : "—",
                            endDate: c.end_date ? new Date(c.end_date).toLocaleDateString("en-IN") : "—",
                            feeType: c.fee_type || "—",
                            totalFee: c.total_fee || 0,
                            feeReceived: c.fee_received || false,
                            advanceTaken: c.advance_taken || false,
                            advanceAmount: c.advance_amount || 0,
                            replacementsAllowed: c.replacements_allowed || 3,
                            trialDays: c.trial_days || 2,
                            customTerms: c.custom_terms,
                            paymentMode: c.payment_mode,
                            transactionId: c.transaction_id,
                          });
                          pdf.save(`contract_${c.client?.client_name || "contract"}.pdf`);
                        }}
                      >
                        <Download className="h-3.5 w-3.5" />
                      </Button>
                      <Link to={`/client/${c.client_id}`}>
                        <Button variant="ghost" size="icon" className="h-7 w-7" title="View Client">
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          }}
        />
      </div>
    </AppLayout>
  );
}
