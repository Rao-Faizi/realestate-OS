"use client";

/**
 * Super Admin system health dashboard (FTLD Ticket 13).
 * Control Plane only — authenticated with X-Control-Plane-Secret.
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import {
  clearControlPlaneSecret,
  fetchSystemHealth,
  getStoredControlPlaneSecret,
  HEALTH_POLL_INTERVAL_MS,
  storeControlPlaneSecret,
  type HealthStatus,
  type SystemHealthResponse,
} from "@/lib/control-plane-health";

const STATUS_STYLES: Record<
  HealthStatus,
  { dot: string; badge: string; label: string }
> = {
  healthy: {
    dot: "bg-[var(--success-text)]",
    badge: "bg-[var(--success-bg)] text-[var(--success-text)]",
    label: "Healthy",
  },
  degraded: {
    dot: "bg-[var(--warning-text)]",
    badge: "bg-[var(--warning-bg)] text-[var(--warning-text)]",
    label: "Degraded",
  },
  unhealthy: {
    dot: "bg-[var(--error-text)]",
    badge: "bg-[var(--error-bg)] text-[var(--error-text)]",
    label: "Unhealthy",
  },
};

function formatCheckedAt(epochSeconds: number): string {
  try {
    return new Date(epochSeconds * 1000).toLocaleString();
  } catch {
    return "—";
  }
}

function StatusBadge({ status }: { status: HealthStatus }) {
  const style = STATUS_STYLES[status];
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-xs font-semibold uppercase tracking-wide ${style.badge}`}
    >
      <span className={`h-2 w-2 rounded-full ${style.dot}`} aria-hidden />
      {style.label}
    </span>
  );
}

export default function SystemHealthPage() {
  const [secretInput, setSecretInput] = useState("");
  const [secret, setSecret] = useState<string | null>(null);
  const [health, setHealth] = useState<SystemHealthResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const stored = getStoredControlPlaneSecret();
    if (stored) setSecret(stored);
  }, []);

  const refresh = useCallback(async (activeSecret: string) => {
    setLoading(true);
    try {
      const data = await fetchSystemHealth(activeSecret);
      setHealth(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : REQUEST_FAILED);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!secret) return;
    void refresh(secret);
    const timer = window.setInterval(() => {
      void refresh(secret);
    }, HEALTH_POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [secret, refresh]);

  function handleUnlock(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = secretInput.trim();
    if (!trimmed) return;
    storeControlPlaneSecret(trimmed);
    setSecret(trimmed);
    setSecretInput("");
  }

  function handleSignOut() {
    clearControlPlaneSecret();
    setSecret(null);
    setHealth(null);
    setError(null);
  }

  if (!secret) {
    return (
      <div className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-4 p-6">
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6">
          <h1 className="text-lg font-semibold text-[var(--text-high)]">
            System Health
          </h1>
          <p className="mt-2 text-sm text-[var(--text-medium)]">
            Super Admin access only. Enter this instance&apos;s Control Plane
            secret to monitor Meta, LLM, and Firebase status.
          </p>
          <form onSubmit={handleUnlock} className="mt-4 flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-sm font-medium text-[var(--text-high)]">
              Control Plane secret
              <input
                type="password"
                required
                autoComplete="off"
                value={secretInput}
                onChange={(e) => setSecretInput(e.target.value)}
                className="min-h-11 rounded-md border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
              />
            </label>
            <button
              type="submit"
              className="min-h-11 rounded-md bg-[var(--color-primary)] px-4 text-sm font-medium text-white"
            >
              Open dashboard
            </button>
          </form>
          <p className="mt-4 text-xs text-[var(--text-disabled)]">
            The secret is kept in this browser tab&apos;s session storage only.
          </p>
        </div>
        <Link
          href="/login"
          className="text-center text-sm text-[var(--text-medium)] hover:text-[var(--text-high)]"
        >
          Back to tenant login
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4 md:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-lg font-semibold text-[var(--text-high)]">
          System Health
        </h1>
        <span className="rounded bg-[var(--background)] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-medium)]">
          Super Admin
        </span>
        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => void refresh(secret)}
            disabled={loading}
            className="min-h-11 rounded-md border border-[var(--border)] px-3 py-2 text-sm font-medium text-[var(--text-high)] disabled:opacity-50"
          >
            {loading ? "Checking…" : "Refresh now"}
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="min-h-11 rounded-md border border-[var(--border)] px-3 py-2 text-sm font-medium text-[var(--text-high)]"
          >
            Lock
          </button>
        </div>
      </div>

      {health && (
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm text-[var(--text-medium)]">Overall status</p>
              <div className="mt-1">
                <StatusBadge status={health.overall_status} />
              </div>
            </div>
            <div className="text-right text-sm text-[var(--text-medium)]">
              <p>Last checked: {formatCheckedAt(health.checked_at)}</p>
              <p className="mt-1">
                Firestore latency threshold: {health.latency_threshold_ms} ms
              </p>
              <p className="mt-1 text-xs text-[var(--text-disabled)]">
                Auto-refreshes every {HEALTH_POLL_INTERVAL_MS / 1000}s
              </p>
            </div>
          </div>
        </div>
      )}

      <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
        <h2 className="text-base font-semibold text-[var(--text-high)]">
          External services
        </h2>
        {!health ? (
          <p className="mt-4 text-sm text-[var(--text-medium)]">
            Running first health check…
          </p>
        ) : (
          <ul className="mt-4 flex flex-col gap-3">
            {health.services.map((service) => (
              <li
                key={service.name}
                className="flex flex-wrap items-start justify-between gap-3 rounded-md border border-[var(--border)] bg-[var(--background)] px-4 py-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-[var(--text-high)]">
                      {service.label}
                    </p>
                    <StatusBadge status={service.status} />
                  </div>
                  <p className="mt-1 text-sm text-[var(--text-medium)]">
                    {service.message}
                  </p>
                  {service.latency_warning && (
                    <p className="mt-1 text-xs font-medium text-[var(--warning-text)]">
                      Latency exceeds configured threshold
                    </p>
                  )}
                </div>
                <p className="font-mono text-sm text-[var(--text-high)]">
                  {service.latency_ms != null ? `${service.latency_ms} ms` : "—"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {error && (
        <p
          role="alert"
          className="rounded-md bg-[var(--error-bg)] px-3 py-2 text-sm text-[var(--error-text)]"
        >
          {error}
        </p>
      )}

      <p className="text-xs text-[var(--text-disabled)]">
        Meta Graph API shows red on 5xx or timeout (FTLD 13.3.1). Firestore
        latency warnings appear when read/write exceeds the instance threshold
        (FTLD 13.3.2).
      </p>
    </div>
  );
}

const REQUEST_FAILED = "The request could not be completed. Please try again.";
