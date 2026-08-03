"use client";

/**
 * Data Management — CSV/PDF export for Admins (FTLD Ticket 14).
 */

import { useState } from "react";
import {
  downloadExportCsv,
  fetchExportJson,
  type ExportDataset,
} from "@/lib/export";
import { downloadExportPdf } from "@/lib/export-pdf";

const DATASET_OPTIONS: { id: ExportDataset; label: string; description: string }[] = [
  {
    id: "leads",
    label: "Leads",
    description: "CRM leads with flattened contact_info fields.",
  },
  {
    id: "properties",
    label: "Properties",
    description: "Listing catalog including minimum acceptable price.",
  },
  {
    id: "deals",
    label: "Deals",
    description: "Closed-won revenue records.",
  },
];

export function DataManagementPanel({ companyName }: { companyName: string }) {
  const [selected, setSelected] = useState<ExportDataset[]>(["leads"]);
  const [busy, setBusy] = useState<"csv" | "pdf" | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  function toggleDataset(id: ExportDataset) {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleCsvExport() {
    if (selected.length === 0) {
      setFeedback("Select at least one dataset.");
      return;
    }
    setBusy("csv");
    setFeedback(null);
    try {
      await downloadExportCsv(selected);
      setFeedback("CSV download started.");
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setBusy(null);
    }
  }

  async function handlePdfExport() {
    if (selected.length === 0) {
      setFeedback("Select at least one dataset.");
      return;
    }
    setBusy("pdf");
    setFeedback(null);
    try {
      const payload = await fetchExportJson(selected);
      downloadExportPdf(payload, companyName);
      setFeedback("PDF download started.");
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
      <h2 className="text-base font-semibold text-[var(--text-high)]">
        Data Management
      </h2>
      <p className="mt-1 text-sm text-[var(--text-medium)]">
        Export tenant data as spreadsheet-ready CSV files or a formatted PDF report.
        Weekly automated backups run via{" "}
        <code className="text-xs">POST /api/tasks/weekly-backup</code> when cloud
        storage is configured.
      </p>

      <fieldset disabled={busy !== null} className="mt-4 flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          {DATASET_OPTIONS.map((option) => {
            const checked = selected.includes(option.id);
            return (
              <label
                key={option.id}
                className="flex cursor-pointer items-start gap-3 rounded-md border border-[var(--border)] bg-[var(--background)] px-3 py-3"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleDataset(option.id)}
                  className="mt-1 h-4 w-4"
                />
                <span>
                  <span className="block text-sm font-medium text-[var(--text-high)]">
                    {option.label}
                  </span>
                  <span className="block text-xs text-[var(--text-medium)]">
                    {option.description}
                  </span>
                </span>
              </label>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleCsvExport}
            className="min-h-11 rounded-md bg-[var(--color-primary)] px-5 text-sm font-medium text-white disabled:opacity-50"
          >
            {busy === "csv" ? "Preparing CSV…" : "Export CSV"}
          </button>
          <button
            type="button"
            onClick={handlePdfExport}
            className="min-h-11 rounded-md border border-[var(--border)] px-5 text-sm font-medium text-[var(--text-high)] disabled:opacity-50"
          >
            {busy === "pdf" ? "Building PDF…" : "Export PDF"}
          </button>
        </div>

        {feedback && (
          <p
            role="status"
            className={`rounded-md px-3 py-2 text-sm ${
              feedback.endsWith("started.")
                ? "bg-[var(--success-bg)] text-[var(--success-text)]"
                : "bg-[var(--error-bg)] text-[var(--error-text)]"
            }`}
          >
            {feedback}
          </p>
        )}
      </fieldset>
    </section>
  );
}
