"use client";

import { useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import { PremiumSelect } from "@/components/ui/premium-select";
import { DownloadReceiptButton } from "@/components/deals/download-receipt-button";
import {
  approveLedgerDeal,
  formatPkrTable,
  markLedgerPayoutPaid,
  TRANSACTION_TYPES,
  type DealStatus,
  type LedgerDeal,
  type TransactionType,
} from "@/lib/deals";
import { INPUT_FIELD_XL } from "@/lib/tokens/ui-tokens";
import { LogTransactionModal } from "@/components/deals/log-transaction-modal";
import { useTenant } from "@/lib/tenant-context";

interface MasterLedgerProps {
  deals: LedgerDeal[];
  loading: boolean;
  isAdmin: boolean;
  tenantId: string;
  userId: string;
}

type TransactionTypeFilter = "all" | TransactionType;
type StatusFilter = "all" | DealStatus;

const FILTER_TRIGGER = `${INPUT_FIELD_XL} flex h-10 w-full min-h-[2.5rem] items-center justify-between gap-2 px-3 text-left text-sm hover:border-slate-300 dark:hover:border-slate-700`;

const TRANSACTION_TYPE_OPTIONS = [
  { value: "all", label: "All Transaction Types" },
  ...TRANSACTION_TYPES.map((type) => ({ value: type, label: type })),
];

const STATUS_OPTIONS = [
  { value: "all", label: "All Statuses" },
  { value: "Pending", label: "Pending" },
  { value: "Approved", label: "Approved" },
];

function filterLedgerDeals(
  deals: LedgerDeal[],
  searchQuery: string,
  transactionTypeFilter: TransactionTypeFilter,
  statusFilter: StatusFilter
): LedgerDeal[] {
  const query = searchQuery.trim().toLowerCase();

  return deals.filter((deal) => {
    if (transactionTypeFilter !== "all" && deal.transaction_type !== transactionTypeFilter) {
      return false;
    }
    if (statusFilter !== "all" && deal.status !== statusFilter) {
      return false;
    }
    if (!query) return true;

    return (
      deal.client_name.toLowerCase().includes(query) ||
      deal.property_title.toLowerCase().includes(query)
    );
  });
}

function StatusBadge({ status }: { status: LedgerDeal["status"] }) {
  const styles =
    status === "Approved"
      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
      : "border-amber-500/30 bg-amber-500/10 text-amber-400";
  return (
    <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase ${styles}`}>
      {status}
    </span>
  );
}

function PayoutBadge({ payoutStatus }: { payoutStatus: LedgerDeal["payout_status"] }) {
  const styles =
    payoutStatus === "Paid"
      ? "border-slate-600/40 bg-slate-800/40 text-slate-400"
      : "border-purple-500/30 bg-purple-500/10 text-purple-300";
  return (
    <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase ${styles}`}>
      {payoutStatus}
    </span>
  );
}

function paymentReference(deal: LedgerDeal): string {
  if (deal.cheque_po_number) {
    const bank = deal.bank_name ? ` · ${deal.bank_name}` : "";
    return `${deal.cheque_po_number}${bank}`;
  }
  return deal.payment_reference || "—";
}

export function MasterLedger({
  deals,
  loading,
  isAdmin,
  tenantId,
  userId,
}: MasterLedgerProps) {
  const tenant = useTenant();
  const companyName = tenant?.company_name || "RealEstate-OS";
  const [modalOpen, setModalOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [transactionTypeFilter, setTransactionTypeFilter] =
    useState<TransactionTypeFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const filteredDeals = useMemo(
    () => filterLedgerDeals(deals, searchQuery, transactionTypeFilter, statusFilter),
    [deals, searchQuery, transactionTypeFilter, statusFilter]
  );

  const filtersActive =
    searchQuery.trim().length > 0 ||
    transactionTypeFilter !== "all" ||
    statusFilter !== "all";

  async function handleApprove(dealId: string) {
    setBusyId(dealId);
    setActionError(null);
    try {
      await approveLedgerDeal(dealId);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not approve transaction.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleMarkPaid(dealId: string) {
    setBusyId(dealId);
    setActionError(null);
    try {
      await markLedgerPayoutPaid(dealId);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not mark payout as paid.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-high)]">Master Ledger</h2>
          <p className="mt-1 text-sm text-[var(--text-medium)]">
            Real-time transaction book synced from Firestore.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500"
        >
          <Plus className="h-4 w-4" aria-hidden />
          Log New Transaction
        </button>
      </div>

      {actionError && (
        <p
          role="alert"
          className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300"
        >
          {actionError}
        </p>
      )}

      {!loading && deals.length > 0 && (
        <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search client or property</span>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
              aria-hidden
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search client or property..."
              className={`h-10 w-full py-2 pl-9 pr-3 text-sm ${INPUT_FIELD_XL}`}
            />
          </label>

          <PremiumSelect
            ariaLabel="Filter by transaction type"
            value={transactionTypeFilter}
            onChange={(next) => setTransactionTypeFilter(next as TransactionTypeFilter)}
            options={TRANSACTION_TYPE_OPTIONS}
            triggerClassName={FILTER_TRIGGER}
            className="w-full min-w-[12rem] lg:w-56"
          />

          <PremiumSelect
            ariaLabel="Filter by status"
            value={statusFilter}
            onChange={(next) => setStatusFilter(next as StatusFilter)}
            options={STATUS_OPTIONS}
            triggerClassName={FILTER_TRIGGER}
            className="w-full min-w-[10rem] lg:w-44"
          />
        </div>
      )}

      <section className={`overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] ${deals.length > 0 && !loading ? "mt-3" : "mt-5"}`}>
        {loading ? (
          <p className="p-5 text-sm text-[var(--text-medium)]">Loading ledger…</p>
        ) : deals.length === 0 ? (
          <p className="p-5 text-sm text-[var(--text-disabled)]">
            No transactions yet — log your first entry to start the ledger.
          </p>
        ) : filteredDeals.length === 0 ? (
          <p className="p-5 text-sm text-[var(--text-medium)]">
            {filtersActive
              ? "No transactions match your current filters."
              : "No transactions to display."}
          </p>
        ) : (
          <div className="scrollbar-ledger overflow-x-auto overscroll-x-contain pb-1.5">
            <table className="min-w-[960px] w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] bg-slate-50 text-[11px] uppercase tracking-wider text-[var(--text-medium)] dark:bg-slate-950/30">
                  <th className="px-4 py-3 font-medium">Client</th>
                  <th className="px-4 py-3 font-medium">Property</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Payment</th>
                  <th className="px-4 py-3 font-medium">Reference</th>
                  <th className="px-4 py-3 font-medium">Worth</th>
                  <th className="px-4 py-3 font-medium">Commission</th>
                  <th className="px-4 py-3 font-medium">Agency Net</th>
                  <th className="px-4 py-3 font-medium">Agent Pay</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Payout</th>
                  <th className="px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredDeals.map((deal) => (
                  <tr
                    key={deal.deal_id}
                    className="border-b border-[var(--border)]/70 transition hover:bg-slate-50 dark:hover:bg-slate-950/20"
                  >
                    <td className="px-4 py-3 font-medium text-[var(--text-high)]">
                      {deal.client_name}
                    </td>
                    <td className="max-w-[180px] truncate px-4 py-3 text-[var(--text-medium)]">
                      {deal.property_title}
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--text-medium)]">
                      {deal.transaction_type}
                    </td>
                    <td className="px-4 py-3 text-[var(--text-medium)]">{deal.payment_mode}</td>
                    <td className="max-w-[160px] truncate px-4 py-3 text-xs text-[var(--text-disabled)]">
                      {paymentReference(deal)}
                    </td>
                    <td className="px-4 py-3 font-mono text-[var(--text-high)]">
                      {formatPkrTable(deal.total_deal_value)}
                    </td>
                    <td className="px-4 py-3 font-mono text-[var(--text-high)]">
                      {formatPkrTable(deal.total_commission)}
                      <span className="ml-1 text-[10px] text-[var(--text-disabled)]">
                        ({deal.gross_commission_percent}%)
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-emerald-400">
                      {formatPkrTable(deal.agency_net_revenue)}
                    </td>
                    <td className="px-4 py-3 font-mono text-purple-300">
                      {formatPkrTable(deal.agent_payout)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={deal.status} />
                    </td>
                    <td className="px-4 py-3">
                      <PayoutBadge payoutStatus={deal.payout_status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex min-w-[7.5rem] flex-wrap items-center gap-1.5">
                        {deal.status === "Approved" && (
                          <DownloadReceiptButton deal={deal} companyName={companyName} />
                        )}
                        {isAdmin && deal.status === "Pending" && (
                          <button
                            type="button"
                            disabled={busyId === deal.deal_id}
                            onClick={() => void handleApprove(deal.deal_id)}
                            className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.2)] transition hover:bg-emerald-500/20 disabled:opacity-50"
                          >
                            Approve Transaction
                          </button>
                        )}
                        {isAdmin &&
                          deal.status === "Approved" &&
                          deal.payout_status === "Unpaid" && (
                            <button
                              type="button"
                              disabled={busyId === deal.deal_id}
                              onClick={() => void handleMarkPaid(deal.deal_id)}
                              className="rounded-lg border border-purple-500/40 bg-purple-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-purple-300 shadow-[0_0_12px_rgba(168,85,247,0.2)] transition hover:bg-purple-500/20 disabled:opacity-50"
                            >
                              Mark Payout Paid
                            </button>
                          )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <LogTransactionModal
        open={modalOpen}
        tenantId={tenantId}
        userId={userId}
        onClose={() => setModalOpen(false)}
      />
    </>
  );
}
