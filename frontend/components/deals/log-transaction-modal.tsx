"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Loader2, X } from "lucide-react";
import { PremiumSelect } from "@/components/ui/premium-select";
import {
  PAYMENT_MODES,
  TRANSACTION_TYPES,
  computeCommissionSplit,
  createLedgerDeal,
  formatPkrTable,
  type LedgerDealInput,
  type PaymentMode,
  type TransactionType,
} from "@/lib/deals";
import { INPUT_FIELD_XL, MODAL_SHELL } from "@/lib/tokens/ui-tokens";

const inputClass = `${INPUT_FIELD_XL} w-full px-3 py-2.5 text-sm`;

export const EMPTY_LEDGER_FORM = {
  client_name: "",
  property_title: "",
  transaction_type: "Earnest Money / Initial Deposit" as TransactionType,
  payment_mode: "Bank Transfer" as PaymentMode,
  payment_reference: "",
  cheque_po_number: "",
  bank_name: "",
  total_deal_value: "",
  gross_commission_percent: "",
  agency_split_percent: "",
};

interface LogTransactionModalProps {
  open: boolean;
  tenantId: string;
  userId: string;
  onClose: () => void;
  onLogged?: () => void;
}

export function LogTransactionModal({
  open,
  tenantId,
  userId,
  onClose,
  onLogged,
}: LogTransactionModalProps) {
  const [form, setForm] = useState(EMPTY_LEDGER_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);

  const needsChequeFields =
    form.payment_mode === "Cheque" || form.payment_mode === "Pay Order";

  const splitPreview = useMemo(() => {
    const worth = Number(form.total_deal_value);
    const gross = Number(form.gross_commission_percent);
    if (!form.agency_split_percent.trim()) return null;
    const agency = Number(form.agency_split_percent);
    if (!worth || !gross || Number.isNaN(agency)) return null;
    return computeCommissionSplit(worth, gross, agency);
  }, [form.total_deal_value, form.gross_commission_percent, form.agency_split_percent]);

  useEffect(() => {
    if (open) {
      setForm(EMPTY_LEDGER_FORM);
      setError(null);
      requestAnimationFrame(() => setVisible(true));
    } else {
      setVisible(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !saving) onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, saving, onClose]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;

    const worth = Number(form.total_deal_value);
    const gross = Number(form.gross_commission_percent);
    const agency = Number(form.agency_split_percent);

    if (!form.client_name.trim() || !form.property_title.trim()) {
      setError("Client name and property title are required.");
      return;
    }
    if (!worth || worth <= 0) {
      setError("Enter a valid total property worth.");
      return;
    }
    if (!gross || gross <= 0 || gross > 100) {
      setError("Gross commission must be between 0 and 100.");
      return;
    }
    if (Number.isNaN(agency) || agency < 0 || agency > 100) {
      setError("Agency split must be between 0 and 100.");
      return;
    }
    if (needsChequeFields && (!form.cheque_po_number.trim() || !form.bank_name.trim())) {
      setError("Cheque/PO number and bank name are required for this payment mode.");
      return;
    }

    const payload: LedgerDealInput = {
      client_name: form.client_name,
      property_title: form.property_title,
      transaction_type: form.transaction_type,
      payment_mode: form.payment_mode,
      total_deal_value: worth,
      gross_commission_percent: gross,
      agency_split_percent: agency,
    };

    if (form.payment_reference.trim()) payload.payment_reference = form.payment_reference;
    if (needsChequeFields) {
      payload.cheque_po_number = form.cheque_po_number;
      payload.bank_name = form.bank_name;
    }

    setSaving(true);
    setError(null);

    try {
      await createLedgerDeal(tenantId, userId, payload);
      onLogged?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not log the transaction.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close transaction form"
        onClick={() => !saving && onClose()}
        className={`absolute inset-0 bg-black/70 backdrop-blur-sm transition-opacity duration-300 ${
          visible ? "opacity-100" : "opacity-0"
        }`}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="log-transaction-title"
        className={`relative z-10 max-h-[min(92vh,900px)] w-full max-w-2xl transition-all duration-300 ${MODAL_SHELL} ${
          visible ? "scale-100 opacity-100" : "scale-95 opacity-0"
        }`}
      >
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-5 dark:border-slate-800/80">
          <div>
            <h2 id="log-transaction-title" className="text-lg font-extrabold text-slate-900 dark:text-white">
              Log New Transaction
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Professional real estate ledger — saved as Pending until Admin approves the transaction.
            </p>
          </div>
          <button
            type="button"
            onClick={() => !saving && onClose()}
            aria-label="Close"
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex min-h-0 flex-1 flex-col">
          <div className="space-y-5 overflow-y-auto px-6 py-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="mb-1.5 block text-xs font-medium text-slate-400">Client Name</span>
                <input
                  type="text"
                  value={form.client_name}
                  onChange={(e) => setForm((p) => ({ ...p, client_name: e.target.value }))}
                  className={inputClass}
                  placeholder="Ahmed Khan"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="mb-1.5 block text-xs font-medium text-slate-400">
                  Property Title / ID
                </span>
                <input
                  type="text"
                  value={form.property_title}
                  onChange={(e) => setForm((p) => ({ ...p, property_title: e.target.value }))}
                  className={inputClass}
                  placeholder="DHA Phase 6 Villa — Block C"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-400">
                  Transaction Type
                </span>
                <PremiumSelect
                  ariaLabel="Transaction type"
                  value={form.transaction_type}
                  onChange={(next) =>
                    setForm((p) => ({
                      ...p,
                      transaction_type: next as TransactionType,
                    }))
                  }
                  options={TRANSACTION_TYPES.map((type) => ({ value: type, label: type }))}
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-400">
                  Payment Mode
                </span>
                <PremiumSelect
                  ariaLabel="Payment mode"
                  value={form.payment_mode}
                  onChange={(next) =>
                    setForm((p) => ({
                      ...p,
                      payment_mode: next as PaymentMode,
                    }))
                  }
                  options={PAYMENT_MODES.map((mode) => ({ value: mode, label: mode }))}
                />
              </label>

              {needsChequeFields ? (
                <>
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-400">
                      Cheque / PO Number
                    </span>
                    <input
                      type="text"
                      value={form.cheque_po_number}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, cheque_po_number: e.target.value }))
                      }
                      className={inputClass}
                      placeholder="CHQ-88421"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-400">
                      Bank Name
                    </span>
                    <input
                      type="text"
                      value={form.bank_name}
                      onChange={(e) => setForm((p) => ({ ...p, bank_name: e.target.value }))}
                      className={inputClass}
                      placeholder="HBL — Gulberg Branch"
                    />
                  </label>
                </>
              ) : (
                <label className="block sm:col-span-2">
                  <span className="mb-1.5 block text-xs font-medium text-slate-400">
                    Payment Reference {form.payment_mode === "Cash" ? "(optional)" : ""}
                  </span>
                  <input
                    type="text"
                    value={form.payment_reference}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, payment_reference: e.target.value }))
                    }
                    className={inputClass}
                    placeholder={
                      form.payment_mode === "Bank Transfer"
                        ? "UTR / IBAN reference"
                        : "Receipt or reference note"
                    }
                  />
                </label>
              )}
            </div>

            <div className="rounded-xl border border-purple-500/20 bg-purple-500/5 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-purple-300">
                Financial Split Engine
              </p>
              <div className="mt-3 grid gap-4 sm:grid-cols-3">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-slate-400">
                    Total Property Worth (PKR)
                  </span>
                  <input
                    type="number"
                    min={1}
                    value={form.total_deal_value}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, total_deal_value: e.target.value }))
                    }
                    className={inputClass}
                    placeholder="125000000"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-slate-400">
                    Gross Commission %
                  </span>
                  <input
                    type="number"
                    min={0.01}
                    max={100}
                    step={0.01}
                    value={form.gross_commission_percent}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, gross_commission_percent: e.target.value }))
                    }
                    className={inputClass}
                    placeholder="2.5"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-slate-400">
                    Agency Split %
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.01}
                    value={form.agency_split_percent}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, agency_split_percent: e.target.value }))
                    }
                    className={inputClass}
                    placeholder="60"
                  />
                </label>
              </div>

              {splitPreview && (
                <div className="mt-4 grid gap-2 sm:grid-cols-3">
                  {[
                    { label: "Total Commission", value: splitPreview.total_commission },
                    { label: "Agency Net Revenue", value: splitPreview.agency_net_revenue },
                    { label: "Agent Payout", value: splitPreview.agent_payout },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className={`${INPUT_FIELD_XL} px-3 py-2.5`}
                    >
                      <p className="text-[11px] text-slate-500">{row.label}</p>
                      <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">
                        {formatPkrTable(row.value)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300"
              >
                {error}
              </p>
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 px-6 py-4 dark:border-slate-800/80">
            <button
              type="button"
              onClick={() => !saving && onClose()}
              className="rounded-lg px-4 py-2 text-sm font-medium text-slate-500 transition hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
              {saving ? "Saving…" : "Submit to Ledger"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
