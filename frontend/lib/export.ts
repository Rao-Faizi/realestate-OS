/**
 * Data export utilities (FTLD Ticket 14).
 */

import { getFirebaseAuth } from "./firebase";

const REQUEST_FAILED = "The request could not be completed. Please try again.";

export type ExportDataset = "leads" | "properties" | "deals";

export interface ExportJsonResponse {
  tenant_id: string;
  datasets: Record<ExportDataset, Record<string, unknown>[]>;
}

function backendBaseUrl(): string {
  const base = process.env.NEXT_PUBLIC_BACKEND_API_URL;
  if (!base) {
    throw new Error("NEXT_PUBLIC_BACKEND_API_URL is not configured for this instance.");
  }
  return base.replace(/\/$/, "");
}

async function authedExportRequest(
  datasets: ExportDataset[],
  format: "csv" | "json"
): Promise<Response> {
  const user = getFirebaseAuth().currentUser;
  if (!user) {
    throw new Error("Your session has expired. Please sign in again.");
  }
  const token = await user.getIdToken();
  return fetch(`${backendBaseUrl()}/api/crm/export`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ datasets, format }),
  });
}

export async function downloadExportCsv(datasets: ExportDataset[]): Promise<void> {
  const response = await authedExportRequest(datasets, "csv");
  if (!response.ok) {
    throw new Error(REQUEST_FAILED);
  }
  const blob = await response.blob();
  const stamp = new Date().toISOString().slice(0, 10);
  const filename =
    datasets.length === 1
      ? `${datasets[0]}-export-${stamp}.csv`
      : `export-${stamp}.zip`;
  const anchor = document.createElement("a");
  anchor.href = URL.createObjectURL(blob);
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(anchor.href);
}

export async function fetchExportJson(
  datasets: ExportDataset[]
): Promise<ExportJsonResponse> {
  const response = await authedExportRequest(datasets, "json");
  if (!response.ok) {
    throw new Error(REQUEST_FAILED);
  }
  return (await response.json()) as ExportJsonResponse;
}

/** Legacy helper used by the Audit page. */
export async function exportLeadsCsv(): Promise<Blob> {
  const user = getFirebaseAuth().currentUser;
  if (!user) {
    throw new Error("Your session has expired. Please sign in again.");
  }
  const token = await user.getIdToken();
  const response = await fetch(`${backendBaseUrl()}/api/crm/export/leads`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw new Error(REQUEST_FAILED);
  }
  return response.blob();
}
