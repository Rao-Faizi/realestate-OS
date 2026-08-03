/**
 * Authenticated client for the FastAPI backend. The browser never
 * holds Meta or AI credentials (FeSD 3.1.6): outbound WhatsApp sends
 * and property writes (embedding generation, hidden pricing) are
 * proxied through the backend with a Firebase ID token attached.
 */

import { getFirebaseAuth } from "./firebase";

const DELIVERY_FAILED = "Message delivery delayed. Retrying...";
const REQUEST_FAILED = "The request could not be completed. Please try again.";

function backendBaseUrl(): string {
  const base = process.env.NEXT_PUBLIC_BACKEND_API_URL;
  if (!base) {
    throw new Error(
      "NEXT_PUBLIC_BACKEND_API_URL is not configured for this instance."
    );
  }
  return base.replace(/\/$/, "");
}

async function authedRequest<T>(
  method: "POST" | "PATCH" | "GET" | "DELETE",
  path: string,
  body: unknown | undefined,
  fallbackError: string
): Promise<T> {
  const user = getFirebaseAuth().currentUser;
  if (!user) {
    throw new Error("Your session has expired. Please sign in again.");
  }
  const token = await user.getIdToken();

  let response: Response;
  try {
    response = await fetch(`${backendBaseUrl()}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new Error(fallbackError);
  }

  if (!response.ok) {
    let detail = fallbackError;
    try {
      const payload = (await response.json()) as { detail?: string };
      if (typeof payload.detail === "string") detail = payload.detail;
    } catch {
      // Non-JSON error body — keep the generic message.
    }
    throw new Error(detail);
  }
  return (await response.json()) as T;
}

/** Send a manual agent message to the lead's WhatsApp (FTLD 6.3.3). */
export async function sendAgentMessage(
  leadId: string,
  text: string
): Promise<void> {
  await authedRequest(
    "POST",
    `/api/crm/leads/${encodeURIComponent(leadId)}/messages`,
    { text },
    DELIVERY_FAILED
  );
}

/** Record a successful login in the audit trail (FTLD 15.3.1). */
export async function recordLoginAudit(): Promise<void> {
  await authedRequest("POST", "/api/crm/audit/login", {}, REQUEST_FAILED);
}

export interface AuditLogEntry {
  log_id?: string;
  tenant_id?: string;
  actor_id?: string;
  actor_role?: string;
  action_type?: string;
  resource_type?: string;
  resource_id?: string;
  route_path?: string;
  result?: string;
  ip_address?: string;
  timestamp?: string;
  metadata?: Record<string, unknown>;
}

export interface AuditLogFilters {
  actor_id?: string;
  action_type?: string;
  start_date?: string;
  end_date?: string;
  limit?: number;
}

/** Fetch filtered audit logs (Admin only — FTLD 15.3.4). */
export async function fetchAuditLogs(
  filters: AuditLogFilters = {}
): Promise<AuditLogEntry[]> {
  const params = new URLSearchParams();
  if (filters.actor_id) params.set("actor_id", filters.actor_id);
  if (filters.action_type) params.set("action_type", filters.action_type);
  if (filters.start_date) params.set("start_date", filters.start_date);
  if (filters.end_date) params.set("end_date", filters.end_date);
  if (filters.limit) params.set("limit", String(filters.limit));
  const qs = params.toString();
  const result = await authedRequest<{ entries: AuditLogEntry[] }>(
    "GET",
    `/api/crm/audit-logs${qs ? `?${qs}` : ""}`,
    undefined,
    REQUEST_FAILED
  );
  return result.entries;
}

/** Export leads as CSV (Admin only — FTLD 15.3.1). Re-exported from export module. */
export { exportLeadsCsv } from "./export";

/** Delete a property listing (Admin only). */
export async function deleteProperty(propertyId: string): Promise<void> {
  await authedRequest(
    "DELETE",
    `/api/crm/properties/${encodeURIComponent(propertyId)}`,
    undefined,
    REQUEST_FAILED
  );
}

export interface NewPropertyInput {
  title: string;
  price: number;
  location: string;
  type: string;
  size?: string | null;
  imageUrl?: string | null;
  minimum_acceptable_price: number | null;
}

export interface UpdatePropertyInput {
  title: string;
  price: number;
  location: string;
  type: string;
  size?: string | null;
  imageUrl?: string | null;
  minimum_acceptable_price?: number | null;
}

/** Create a listing; the backend generates its RAG embedding (5.3.1). */
export async function createProperty(input: NewPropertyInput): Promise<string> {
  const result = await authedRequest<{ property_id: string }>(
    "POST",
    "/api/crm/properties",
    input,
    REQUEST_FAILED
  );
  return result.property_id;
}

/** Update listing details and refresh embedding (Admin only). */
export async function updateProperty(
  propertyId: string,
  input: UpdatePropertyInput
): Promise<void> {
  await authedRequest(
    "PATCH",
    `/api/crm/properties/${encodeURIComponent(propertyId)}`,
    input,
    REQUEST_FAILED
  );
}

/** Mark a listing Available/Sold (Sold excludes it from AI matching). */
export async function setPropertyStatus(
  propertyId: string,
  status: "Available" | "Sold"
): Promise<void> {
  await authedRequest(
    "PATCH",
    `/api/crm/properties/${encodeURIComponent(propertyId)}/status`,
    { status },
    REQUEST_FAILED
  );
}
