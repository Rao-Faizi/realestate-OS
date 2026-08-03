/**
 * Client-side Transaction Voucher / Receipt PDF for approved ledger deals.
 */

import type { LedgerDeal } from "@/lib/deals";
import { formatPkrTable } from "@/lib/deals";

export interface LedgerReceiptOptions {
  companyName: string;
}

function formatPaymentReference(deal: LedgerDeal): string {
  if (deal.cheque_po_number) {
    const bank = deal.bank_name ? ` · Bank: ${deal.bank_name}` : "";
    return `Cheque/PO No. ${deal.cheque_po_number}${bank}`;
  }
  return deal.payment_reference?.trim() || "—";
}

function formatTransactionDate(deal: LedgerDeal): string {
  const millis = deal.created_at?.toMillis?.();
  if (millis) {
    return new Date(millis).toLocaleString("en-PK", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  }
  return "—";
}

function drawApprovedBadge(doc: import("jspdf").jsPDF, x: number, y: number): void {
  const badgeWidth = 72;
  const badgeHeight = 10;
  doc.setFillColor(22, 163, 74);
  doc.roundedRect(x, y, badgeWidth, badgeHeight, 2, 2, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.text("TRANSACTION STATUS: APPROVED", x + badgeWidth / 2, y + 6.5, { align: "center" });
}

export async function downloadLedgerReceiptPdf(
  deal: LedgerDeal,
  options: LedgerReceiptOptions
): Promise<void> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);

  const companyName = options.companyName.trim() || "RealEstate-OS";
  const generatedAt = new Date().toLocaleString("en-PK", {
    dateStyle: "full",
    timeStyle: "medium",
  });
  const receiptId = deal.deal_id.toUpperCase();

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 16;

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 32, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(`${companyName.toUpperCase()}`, marginX, 14);
  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.text("TRANSACTION VOUCHER", marginX, 22);

  doc.setTextColor(148, 163, 184);
  doc.setFontSize(8);
  doc.text("Official receipt for approved ledger transaction", marginX, 28);

  drawApprovedBadge(doc, pageWidth - marginX - 72, 10);

  let cursorY = 42;
  doc.setTextColor(30, 41, 59);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("Receipt Metadata", marginX, cursorY);
  cursorY += 6;

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.line(marginX, cursorY, pageWidth - marginX, cursorY);
  cursorY += 8;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text("Receipt ID", marginX, cursorY);
  doc.text("Transaction Date", marginX + 88, cursorY);
  doc.text("Generated On", marginX + 176, cursorY);
  cursorY += 5;

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text(receiptId, marginX, cursorY);
  doc.text(formatTransactionDate(deal), marginX + 88, cursorY);
  doc.setFont("helvetica", "normal");
  doc.text(generatedAt, marginX + 176, cursorY);
  cursorY += 14;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  doc.text("Transaction Details", marginX, cursorY);
  cursorY += 4;

  autoTable(doc, {
    startY: cursorY,
    theme: "grid",
    styles: {
      fontSize: 9,
      cellPadding: 3.5,
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [71, 85, 105],
      fontStyle: "bold",
    },
    columnStyles: {
      0: { cellWidth: 48, fontStyle: "bold", textColor: [100, 116, 139] },
      1: { cellWidth: "auto" },
    },
    body: [
      ["Client Name", deal.client_name],
      ["Property Title / ID", `${deal.property_title} · ${deal.deal_id}`],
      ["Transaction Type", deal.transaction_type],
      ["Payment Mode", deal.payment_mode],
      ["Payment Reference", formatPaymentReference(deal)],
      ["Payout Status", deal.payout_status],
    ],
    margin: { left: marginX, right: marginX },
  });

  cursorY =
    (doc as import("jspdf").jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? cursorY;
  cursorY += 12;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  doc.text("Financial Ledger Breakdown", marginX, cursorY);
  cursorY += 4;

  autoTable(doc, {
    startY: cursorY,
    head: [["Description", "Amount (PKR)"]],
    body: [
      ["Total Property Worth", formatPkrTable(deal.total_deal_value)],
      [
        `Gross Commission (${deal.gross_commission_percent}%)`,
        formatPkrTable(deal.total_commission),
      ],
      [
        `Agency Net Split (${deal.agency_split_percent}%)`,
        formatPkrTable(deal.agency_net_revenue),
      ],
      ["Agent Payout", formatPkrTable(deal.agent_payout)],
    ],
    theme: "striped",
    styles: {
      fontSize: 9,
      cellPadding: 4,
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    columnStyles: {
      0: { cellWidth: 110 },
      1: { halign: "right", fontStyle: "bold" },
    },
    margin: { left: marginX, right: marginX },
  });

  cursorY =
    (doc as import("jspdf").jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? cursorY;
  cursorY += 10;

  doc.setDrawColor(226, 232, 240);
  doc.line(marginX, cursorY, pageWidth - marginX, cursorY);
  cursorY += 8;

  doc.setFont("helvetica", "italic");
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  const disclaimer =
    "This voucher is system-generated from the approved financial ledger. It serves as an official record of the transaction details and commission split at the time of approval.";
  const wrapped = doc.splitTextToSize(disclaimer, pageWidth - marginX * 2);
  doc.text(wrapped, marginX, cursorY);

  const footerY = doc.internal.pageSize.getHeight() - 12;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(148, 163, 184);
  doc.text(`${companyName} · Financial Ledger Receipt`, marginX, footerY);
  doc.text(`Tenant ${deal.tenant_id}`, pageWidth - marginX, footerY, { align: "right" });

  const stamp = new Date().toISOString().slice(0, 10);
  doc.save(`receipt-${deal.deal_id.slice(0, 8)}-${stamp}.pdf`);
}
