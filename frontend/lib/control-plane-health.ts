/**
 * Control Plane system health API (FTLD Ticket 13).
 * Authenticated with X-Control-Plane-Secret — not a tenant Firebase JWT.
 */

const SESSION_KEY = "realestate_os_control_plane_secret";
const REQUEST_FAILED = "The request could not be completed. Please try again.";

export type HealthStatus = "healthy" | "degraded" | "unhealthy";

export interface ServiceHealth {
  name: string;
  label: string;
  status: HealthStatus;
  latency_ms: number | null;
  message: string;
  latency_warning: boolean;
}

export interface SystemHealthResponse {
  checked_at: number;
  overall_status: HealthStatus;
  latency_threshold_ms: number;
  services: ServiceHealth[];
}

function backendBaseUrl(): string {
  const base = process.env.NEXT_PUBLIC_BACKEND_API_URL;
  if (!base) {
    throw new Error("NEXT_PUBLIC_BACKEND_API_URL is not configured for this instance.");
  }
  return base.replace(/\/$/, "");
}

export function getStoredControlPlaneSecret(): string | null {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem(SESSION_KEY);
}

export function storeControlPlaneSecret(secret: string): void {
  sessionStorage.setItem(SESSION_KEY, secret.trim());
}

export function clearControlPlaneSecret(): void {
  sessionStorage.removeItem(SESSION_KEY);
}

export async function fetchSystemHealth(
  controlPlaneSecret: string
): Promise<SystemHealthResponse> {
  const response = await fetch(`${backendBaseUrl()}/api/control-plane/system-health`, {
    headers: { "X-Control-Plane-Secret": controlPlaneSecret.trim() },
    cache: "no-store",
  });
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
  return (await response.json()) as SystemHealthResponse;
}

/** Default polling interval for live status updates (FTLD 13.3.3). */
export const HEALTH_POLL_INTERVAL_MS = 30_000;
