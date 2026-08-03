/**
 * Generate a formatted PDF export from flattened dataset rows (FTLD 14.3.2).
 */

import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { ExportDataset, ExportJsonResponse } from "@/lib/export";

const DATASET_LABELS: Record<ExportDataset, string> = {
  leads: "Leads",
  properties: "Properties",
  deals: "Deals",
};

function tableColumns(rows: Record<string, unknown>[]): string[] {
  const keys: string[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      if (!seen.has(key)) {
        seen.add(key);
        keys.push(key);
      }
    }
  }
  return keys.slice(0, 12);
}

export function downloadExportPdf(
  payload: ExportJsonResponse,
  companyName: string
): void {
  const doc = new jsPDF({ orientation: "landscape" });
  const generatedAt = new Date().toLocaleString();

  doc.setFontSize(16);
  doc.text(`${companyName} — Data Export`, 14, 16);
  doc.setFontSize(10);
  doc.text(`Tenant: ${payload.tenant_id}`, 14, 24);
  doc.text(`Generated: ${generatedAt}`, 14, 30);

  let startY = 38;
  for (const dataset of Object.keys(payload.datasets) as ExportDataset[]) {
    const rows = payload.datasets[dataset] ?? [];
    const label = DATASET_LABELS[dataset] ?? dataset;
    doc.setFontSize(12);
    doc.text(`${label} (${rows.length})`, 14, startY);
    startY += 6;

    if (rows.length === 0) {
      doc.setFontSize(10);
      doc.text("No records.", 14, startY + 4);
      startY += 14;
      continue;
    }

    const columns = tableColumns(rows);
    autoTable(doc, {
      startY,
      head: [columns],
      body: rows.map((row) =>
        columns.map((column) => String(row[column] ?? ""))
      ),
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [41, 98, 255] },
      margin: { left: 14, right: 14 },
    });
    startY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY
      ? (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 12
      : startY + 20;

    if (startY > 180) {
      doc.addPage();
      startY = 16;
    }
  }

  const stamp = new Date().toISOString().slice(0, 10);
  doc.save(`export-${payload.tenant_id}-${stamp}.pdf`);
}
