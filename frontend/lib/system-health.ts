/**
 * Tenant dashboard system health API (Admin + Agent read; Admin control actions).
 */

import { getFirebaseAuth } from "./firebase";

const REQUEST_FAILED = "The request could not be completed. Please try again.";

export type UiLevel = "green" | "yellow" | "red";

export interface ServiceHealthRow {
  name: string;
  label: string;
  status: string;
  ui_level: UiLevel;
  latency_ms: number | null;
  uptime_percent: number;
  message: string;
  latency_warning: boolean;
}

export interface SystemHealthPayload {
  status: string;
  environment: string;
  checked_at: number;
  overall_status: string;
  overall_ui_level: UiLevel;
  uptime_percent: number;
  uptime_24h_percent?: number;
  latency_threshold_ms: number;
  services: ServiceHealthRow[];
  history?: HealthHistoryPoint[];
}

export interface HealthHistoryPoint {
  checked_at: number;
  overall_ui_level: UiLevel;
  uptime_percent: number;
  overall_status?: string;
}

export const HEALTH_POLL_MS = 30_000;

function backendBaseUrl(): string {
  const base = process.env.NEXT_PUBLIC_BACKEND_API_URL;
  if (!base) {
    throw new Error("NEXT_PUBLIC_BACKEND_API_URL is not configured for this instance.");
  }
  return base.replace(/\/$/, "");
}

async function authedFetch(
  path: string,
  init: RequestInit = {},
  controlPlaneSecret?: string
): Promise<Response> {
  const user = getFirebaseAuth().currentUser;
  if (!user) throw new Error("Your session has expired. Please sign in again.");
  const token = await user.getIdToken();
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    ...(init.headers as Record<string, string> | undefined),
  };
  if (controlPlaneSecret?.trim()) {
    headers["X-Control-Plane-Secret"] = controlPlaneSecret.trim();
  }
  return fetch(`${backendBaseUrl()}${path}`, { ...init, headers, cache: "no-store" });
}

async function parseJson<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let detail = REQUEST_FAILED;
    try {
      const payload = (await response.json()) as { detail?: string };
      if (typeof payload.detail === "string") detail = payload.detail;
    } catch {
      /* keep generic */
    }
    throw new Error(detail);
  }
  return (await response.json()) as T;
}

/** Authenticated health for Admin + Agent dashboards. */
export async function fetchSystemStatus(): Promise<SystemHealthPayload> {
  const response = await authedFetch("/api/crm/system-status");
  return parseJson<SystemHealthPayload>(response);
}

/** Public /health mirror (fallback if CRM route unavailable). */
export async function fetchPublicHealth(): Promise<SystemHealthPayload> {
  const response = await fetch(`${backendBaseUrl()}/health`, { cache: "no-store" });
  return parseJson<SystemHealthPayload>(response);
}

export async function alertAdmin(params: {
  service_name?: string | null;
  message?: string;
  overall_status: string;
}): Promise<number> {
  const response = await authedFetch("/api/crm/system-health/alerts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      service_name: params.service_name ?? null,
      message: params.message ?? "",
      overall_status: params.overall_status,
    }),
  });
  const body = await parseJson<{ sent: number }>(response);
  return body.sent;
}

export async function rerunHealthProbe(
  controlPlaneSecret: string
): Promise<SystemHealthPayload> {
  const response = await authedFetch(
    "/api/crm/system-health/probe",
    { method: "POST" },
    controlPlaneSecret
  );
  return parseJson<SystemHealthPayload>(response);
}

export async function updateLatencyThreshold(
  latencyThresholdMs: number,
  controlPlaneSecret: string
): Promise<number> {
  const response = await authedFetch(
    "/api/crm/system-config",
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ latency_threshold_ms: latencyThresholdMs }),
    },
    controlPlaneSecret
  );
  const body = await parseJson<{ latency_threshold_ms: number }>(response);
  return body.latency_threshold_ms;
}

export const UI_LEVEL_STYLES: Record<
  UiLevel,
  { dot: string; badge: string; label: string }
> = {
  green: {
    dot: "bg-[var(--success-text)]",
    badge: "bg-[var(--success-bg)] text-[var(--success-text)]",
    label: "Healthy",
  },
  yellow: {
    dot: "bg-[var(--warning-text)]",
    badge: "bg-[var(--warning-bg)] text-[var(--warning-text)]",
    label: "Degraded",
  },
  red: {
    dot: "bg-[var(--error-text)]",
    badge: "bg-[var(--error-bg)] text-[var(--error-text)]",
    label: "Down",
  },
};
