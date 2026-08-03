"use client";

import { useState } from "react";
import { FileText } from "lucide-react";
import { downloadLedgerReceiptPdf } from "@/lib/ledger-receipt-pdf";
import type { LedgerDeal } from "@/lib/deals";

interface DownloadReceiptButtonProps {
  deal: LedgerDeal;
  companyName: string;
}

export function DownloadReceiptButton({ deal, companyName }: DownloadReceiptButtonProps) {
  const [busy, setBusy] = useState(false);

  async function handleDownload() {
    if (busy) return;
    setBusy(true);
    try {
      await new Promise<void>((resolve) => {
        window.requestAnimationFrame(() => resolve());
      });
      await downloadLedgerReceiptPdf(deal, { companyName });
    } catch (err) {
      console.error("Receipt download failed:", err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      title="Download Receipt"
      aria-label="Download Receipt"
      disabled={busy}
      onClick={() => void handleDownload()}
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700/60 bg-slate-900/50 text-slate-300 transition hover:border-indigo-500/40 hover:bg-indigo-500/10 hover:text-indigo-300 disabled:cursor-wait disabled:opacity-60"
    >
      <FileText className="h-3.5 w-3.5" aria-hidden />
    </button>
  );
}
