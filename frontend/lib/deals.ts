/**
 * Manual Financial Ledger & Commissions Hub — Firestore deals collection.
 */

import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  type Timestamp,
  type Unsubscribe,
} from "firebase/firestore";
import { getDb } from "./firebase";

export const TRANSACTION_TYPES = [
  "Earnest Money / Initial Deposit",
  "Down Payment",
  "Final Settlement",
] as const;

export const PAYMENT_MODES = ["Cheque", "Pay Order", "Bank Transfer", "Cash"] as const;

export type TransactionType = (typeof TRANSACTION_TYPES)[number];
export type PaymentMode = (typeof PAYMENT_MODES)[number];
export type DealStatus = "Pending" | "Approved";
export type PayoutStatus = "Unpaid" | "Paid";

export interface LedgerDeal {
  deal_id: string;
  tenant_id: string;
  client_name: string;
  property_title: string;
  transaction_type: TransactionType;
  payment_mode: PaymentMode;
  payment_reference?: string | null;
  cheque_po_number?: string | null;
  bank_name?: string | null;
  total_deal_value: number;
  gross_commission_percent: number;
  agency_split_percent: number;
  total_commission: number;
  agency_net_revenue: number;
  agent_payout: number;
  status: DealStatus;
  payout_status: PayoutStatus;
  created_by: string;
  created_at?: Timestamp;
}

export interface LedgerDealInput {
  client_name: string;
  property_title: string;
  transaction_type: TransactionType;
  payment_mode: PaymentMode;
  payment_reference?: string;
  cheque_po_number?: string;
  bank_name?: string;
  total_deal_value: number;
  gross_commission_percent: number;
  agency_split_percent: number;
}

export interface LedgerFinancialInsights {
  totalSalesVolume: number;
  netAgencyRevenue: number;
  pendingAgentPayouts: number;
  totalPayoutsFormed: number;
  approvedDealCount: number;
}

export const EMPTY_LEDGER_INSIGHTS: LedgerFinancialInsights = {
  totalSalesVolume: 0,
  netAgencyRevenue: 0,
  pendingAgentPayouts: 0,
  totalPayoutsFormed: 0,
  approvedDealCount: 0,
};

export function computeCommissionSplit(
  totalDealValue: number,
  grossCommissionPercent: number,
  agencySplitPercent: number
) {
  const total_commission = (totalDealValue * grossCommissionPercent) / 100;
  const agency_net_revenue = (total_commission * agencySplitPercent) / 100;
  const agent_payout = total_commission - agency_net_revenue;
  return { total_commission, agency_net_revenue, agent_payout };
}

export function computeLedgerInsights(deals: LedgerDeal[]): LedgerFinancialInsights {
  const approved = deals.filter((deal) => deal.status === "Approved");

  return {
    totalSalesVolume: approved.reduce((sum, deal) => sum + deal.total_deal_value, 0),
    netAgencyRevenue: approved.reduce((sum, deal) => sum + deal.agency_net_revenue, 0),
    pendingAgentPayouts: approved
      .filter((deal) => deal.payout_status === "Unpaid")
      .reduce((sum, deal) => sum + deal.agent_payout, 0),
    totalPayoutsFormed: approved.reduce((sum, deal) => sum + deal.agent_payout, 0),
    approvedDealCount: approved.length,
  };
}

/** Format large PKR amounts for executive cards (e.g. "PKR 12.5 Crore"). */
export function formatPkrExecutive(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return "PKR 0";
  if (amount >= 10_000_000) {
    const crore = amount / 10_000_000;
    const formatted = crore >= 100 ? crore.toFixed(0) : crore.toFixed(1);
    return `PKR ${formatted.replace(/\.0$/, "")} Crore`;
  }
  if (amount >= 100_000) {
    const lakh = amount / 100_000;
    return `PKR ${lakh.toFixed(1).replace(/\.0$/, "")} Lakh`;
  }
  return `PKR ${Math.round(amount).toLocaleString("en-PK")}`;
}

/** Compact PKR for tight UI surfaces (ring center, badges). */
export function formatPkrCompact(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return "PKR 0";
  if (amount >= 10_000_000) {
    const crore = amount / 10_000_000;
    const formatted = crore >= 100 ? crore.toFixed(0) : crore.toFixed(1);
    return `PKR ${formatted.replace(/\.0$/, "")}Cr`;
  }
  if (amount >= 1_000_000) {
    const million = amount / 1_000_000;
    return `PKR ${million.toFixed(1).replace(/\.0$/, "")}M`;
  }
  if (amount >= 100_000) {
    const lakh = amount / 100_000;
    return `PKR ${lakh.toFixed(1).replace(/\.0$/, "")}L`;
  }
  if (amount >= 1_000) {
    return `PKR ${Math.round(amount / 1_000)}K`;
  }
  return `PKR ${Math.round(amount).toLocaleString("en-PK")}`;
}

export function formatPkrTable(amount: number): string {
  if (!Number.isFinite(amount)) return "—";
  return `PKR ${Math.round(amount).toLocaleString("en-PK")}`;
}

function mapLedgerDoc(id: string, data: Record<string, unknown>): LedgerDeal {
  return {
    deal_id: id,
    tenant_id: String(data.tenant_id ?? ""),
    client_name: String(data.client_name ?? ""),
    property_title: String(data.property_title ?? ""),
    transaction_type: data.transaction_type as TransactionType,
    payment_mode: data.payment_mode as PaymentMode,
    payment_reference: (data.payment_reference as string | null | undefined) ?? null,
    cheque_po_number: (data.cheque_po_number as string | null | undefined) ?? null,
    bank_name: (data.bank_name as string | null | undefined) ?? null,
    total_deal_value: Number(data.total_deal_value ?? 0),
    gross_commission_percent: Number(data.gross_commission_percent ?? 0),
    agency_split_percent: Number(data.agency_split_percent ?? 0),
    total_commission: Number(data.total_commission ?? 0),
    agency_net_revenue: Number(data.agency_net_revenue ?? 0),
    agent_payout: Number(data.agent_payout ?? 0),
    status: (data.status as DealStatus) ?? "Pending",
    payout_status: (data.payout_status as PayoutStatus) ?? "Unpaid",
    created_by: String(data.created_by ?? ""),
    created_at: data.created_at as Timestamp | undefined,
  };
}

export function subscribeToLedgerDeals(
  tenantId: string,
  onDeals: (deals: LedgerDeal[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const dealsQuery = query(collection(getDb(), "deals"), where("tenant_id", "==", tenantId));

  return onSnapshot(
    dealsQuery,
    (snapshot) => {
      const deals = snapshot.docs.map((docSnap) =>
        mapLedgerDoc(docSnap.id, docSnap.data() as Record<string, unknown>)
      );
      deals.sort(
        (a, b) => (b.created_at?.toMillis?.() ?? 0) - (a.created_at?.toMillis?.() ?? 0)
      );
      onDeals(deals);
    },
    onError
  );
}

export async function createLedgerDeal(
  tenantId: string,
  userId: string,
  input: LedgerDealInput
): Promise<string> {
  const { total_commission, agency_net_revenue, agent_payout } = computeCommissionSplit(
    input.total_deal_value,
    input.gross_commission_percent,
    input.agency_split_percent
  );

  const payload: Record<string, unknown> = {
    tenant_id: tenantId,
    client_name: input.client_name.trim(),
    property_title: input.property_title.trim(),
    transaction_type: input.transaction_type,
    payment_mode: input.payment_mode,
    total_deal_value: input.total_deal_value,
    gross_commission_percent: input.gross_commission_percent,
    agency_split_percent: input.agency_split_percent,
    total_commission,
    agency_net_revenue,
    agent_payout,
    status: "Pending",
    payout_status: "Unpaid",
    created_by: userId,
    created_at: serverTimestamp(),
  };

  if (input.payment_reference?.trim()) {
    payload.payment_reference = input.payment_reference.trim();
  }
  if (input.cheque_po_number?.trim()) {
    payload.cheque_po_number = input.cheque_po_number.trim();
  }
  if (input.bank_name?.trim()) {
    payload.bank_name = input.bank_name.trim();
  }

  const ref = await addDoc(collection(getDb(), "deals"), payload);
  return ref.id;
}

export async function approveLedgerDeal(dealId: string): Promise<void> {
  await updateDoc(doc(getDb(), "deals", dealId), { status: "Approved" });
}

export async function markLedgerPayoutPaid(dealId: string): Promise<void> {
  await updateDoc(doc(getDb(), "deals", dealId), { payout_status: "Paid" });
}
