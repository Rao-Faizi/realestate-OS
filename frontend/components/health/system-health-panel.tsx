"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/dashboard/page-header";
import { ControlPlaneSecretModal } from "@/components/health/control-plane-secret-modal";
import { HealthScoreRing } from "@/components/health/health-score-ring";
import {
  ServiceHealthCard,
  ServiceHealthCardSkeleton,
} from "@/components/health/service-health-card";
import { UptimeHistoryChart } from "@/components/health/uptime-history-chart";
import { useAuth } from "@/lib/auth-context";
import {
  HEALTH_POLL_MS,
  UI_LEVEL_STYLES,
  alertAdmin,
  fetchSystemStatus,
  rerunHealthProbe,
  updateLatencyThreshold,
  type SystemHealthPayload,
  type UiLevel,
} from "@/lib/system-health";

function formatCheckedAt(epochSeconds: number): string {
  try {
    return new Date(epochSeconds * 1000).toLocaleString();
  } catch {
    return "—";
  }
}

function StatusBadge({ level }: { level: UiLevel }) {
  const style = UI_LEVEL_STYLES[level];
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${style.badge}`}
    >
      <span className={`h-2 w-2 rounded-full ${style.dot} ${level !== "red" ? "animate-pulse" : ""}`} aria-hidden />
      {style.label}
    </span>
  );
}

type ModalAction = "probe" | "config" | null;

export function SystemHealthPanel() {
  const { claims } = useAuth();
  const isAdmin = claims?.role === "Admin";

  const [health, setHealth] = useState<SystemHealthPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [alertBusy, setAlertBusy] = useState(false);
  const [alertFeedback, setAlertFeedback] = useState<string | null>(null);
  const [modalAction, setModalAction] = useState<ModalAction>(null);
  const [modalBusy, setModalBusy] = useState(false);
  const [thresholdInput, setThresholdInput] = useState("500");
  const [secondsUntilRefresh, setSecondsUntilRefresh] = useState(HEALTH_POLL_MS / 1000);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchSystemStatus();
      setHealth(data);
      setThresholdInput(String(data.latency_threshold_ms));
      setError(null);
      setSecondsUntilRefresh(HEALTH_POLL_MS / 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load system health.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const pollTimer = window.setInterval(() => {
      void refresh();
    }, HEALTH_POLL_MS);
    return () => window.clearInterval(pollTimer);
  }, [refresh]);

  useEffect(() => {
    const tick = window.setInterval(() => {
      setSecondsUntilRefresh((prev) => (prev <= 1 ? HEALTH_POLL_MS / 1000 : prev - 1));
    }, 1000);
    return () => window.clearInterval(tick);
  }, []);

  const hasIssue =
    health &&
    (health.overall_ui_level !== "green" ||
      health.services.some((s) => s.ui_level !== "green"));

  async function handleAlertAdmin() {
    if (!health) return;
    setAlertBusy(true);
    setAlertFeedback(null);
    try {
      const degraded = health.services.find((s) => s.ui_level !== "green");
      const sent = await alertAdmin({
        service_name: degraded?.label ?? null,
        message: degraded?.message ?? `Overall status: ${health.overall_status}`,
        overall_status: health.overall_status,
      });
      setAlertFeedback(
        sent > 0
          ? `Alert sent to ${sent} admin${sent === 1 ? "" : "s"}.`
          : "No active admins found to notify."
      );
    } catch (err) {
      setAlertFeedback(err instanceof Error ? err.message : "Could not send alert.");
    } finally {
      setAlertBusy(false);
    }
  }

  async function handleModalConfirm(secret: string) {
    setModalBusy(true);
    try {
      if (modalAction === "probe") {
        const data = await rerunHealthProbe(secret);
        setHealth(data);
        setThresholdInput(String(data.latency_threshold_ms));
      } else if (modalAction === "config") {
        const ms = Number(thresholdInput);
        if (!Number.isFinite(ms) || ms < 100 || ms > 5000) {
          throw new Error("Threshold must be between 100 and 5000 ms.");
        }
        const saved = await updateLatencyThreshold(ms, secret);
        setThresholdInput(String(saved));
        await refresh();
      }
      setModalAction(null);
      setError(null);
    } finally {
      setModalBusy(false);
    }
  }

  const uptime24h = health?.uptime_24h_percent ?? health?.uptime_percent ?? 0;

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        description="Live status of connected APIs — Meta WhatsApp, Gemini AI, Firebase, and more."
        badge={isAdmin ? "Admin" : "Read-only"}
        icon="health"
        actions={
          <>
            <span className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text-medium)]">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--success-text)] opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--success-text)]" />
              </span>
              Live · {secondsUntilRefresh}s
            </span>
            <button
              type="button"
              onClick={() => void refresh()}
              disabled={loading}
              className="min-h-10 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--text-high)] transition hover:border-[var(--text-disabled)] disabled:opacity-50"
            >
              {loading ? "Refreshing…" : "Refresh now"}
            </button>
          </>
        }
      />

      {health ? (
        <section className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
          <div className="grid gap-6 p-6 lg:grid-cols-[auto_1fr] lg:items-center">
            <HealthScoreRing
              score={health.uptime_percent}
              level={health.overall_ui_level}
              label="Now"
            />
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <StatusBadge level={health.overall_ui_level} />
                <span className="text-sm text-[var(--text-medium)]">
                  Environment:{" "}
                  <span className="font-medium text-[var(--text-high)]">{health.environment}</span>
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] px-4 py-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-disabled)]">
                    24h uptime
                  </p>
                  <p className="mt-1 font-mono text-xl tabular-nums text-[var(--text-high)]">
                    {uptime24h}%
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] px-4 py-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-disabled)]">
                    Latency threshold
                  </p>
                  <p className="mt-1 font-mono text-xl tabular-nums text-[var(--text-high)]">
                    {health.latency_threshold_ms}
                    <span className="text-sm text-[var(--text-medium)]"> ms</span>
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] px-4 py-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-disabled)]">
                    Last checked
                  </p>
                  <p className="mt-1 text-sm text-[var(--text-high)]">
                    {formatCheckedAt(health.checked_at)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <div className="h-40 animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)]" />
      )}

      <UptimeHistoryChart history={health?.history ?? []} uptime24h={uptime24h} />

      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-[var(--text-high)]">Connected services</h2>
            <p className="mt-1 text-xs text-[var(--text-medium)]">
              Green &lt; 200ms · Yellow 200–500ms · Red &gt; 500ms or unreachable
            </p>
          </div>
        </div>

        {!health ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <ServiceHealthCardSkeleton key={i} />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {health.services.map((service) => (
              <ServiceHealthCard key={service.name} service={service} />
            ))}
          </div>
        )}
      </section>

      {!isAdmin && (
        <section
          className={`rounded-2xl border p-6 ${
            hasIssue
              ? "border-[var(--warning-text)]/40 bg-[var(--warning-bg)]/30"
              : "border-[var(--border)] bg-[var(--surface)]"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-[var(--text-high)]">Report an issue</h2>
              <p className="mt-1 max-w-xl text-sm text-[var(--text-medium)]">
                This view is read-only. When a service is degraded or down, notify your Admin
                instantly.
              </p>
            </div>
            <button
              type="button"
              disabled={!hasIssue || alertBusy}
              onClick={() => void handleAlertAdmin()}
              className="min-h-11 rounded-lg bg-[var(--color-primary)] px-6 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {alertBusy ? "Sending alert…" : "Alert Admin"}
            </button>
          </div>
          {!hasIssue && (
            <p className="mt-3 text-xs text-[var(--text-disabled)]">
              All systems healthy — alerting unlocks when any service turns yellow or red.
            </p>
          )}
          {alertFeedback && (
            <p role="status" className="mt-3 text-sm font-medium text-[var(--text-high)]">
              {alertFeedback}
            </p>
          )}
        </section>
      )}

      {isAdmin && (
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--background)]">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden className="text-[var(--text-medium)]">
                <path
                  d="M7 11V8a5 5 0 0 1 10 0v3M6 11h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1Z"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-semibold text-[var(--text-high)]">Admin controls</h2>
              <p className="mt-1 text-sm text-[var(--text-medium)]">
                State-changing actions require the Control Plane secret — verified on the server
                only.
              </p>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setModalAction("probe")}
              className="min-h-11 rounded-lg bg-[var(--color-primary)] px-5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90"
            >
              Run probe now
            </button>
            <button
              type="button"
              onClick={() => setModalAction("config")}
              className="min-h-11 rounded-lg border border-[var(--border)] bg-[var(--background)] px-5 text-sm font-medium text-[var(--text-high)] transition hover:border-[var(--text-disabled)]"
            >
              Edit latency threshold
            </button>
            <Link
              href="/control-plane/system-health"
              className="min-h-11 rounded-lg border border-[var(--border)] bg-[var(--background)] px-5 py-2.5 text-sm font-medium text-[var(--text-high)] transition hover:border-[var(--text-disabled)]"
            >
              Platform monitor
            </Link>
          </div>
          {modalAction === "config" && (
            <label className="mt-5 flex max-w-xs flex-col gap-2 text-sm font-medium text-[var(--text-high)]">
              Firestore latency threshold (ms)
              <input
                type="number"
                min={100}
                max={5000}
                value={thresholdInput}
                onChange={(e) => setThresholdInput(e.target.value)}
                className="min-h-11 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 font-mono text-sm"
              />
            </label>
          )}
        </section>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-[var(--error-text)]/30 bg-[var(--error-bg)] px-4 py-3 text-sm text-[var(--error-text)]"
        >
          {error}
        </p>
      )}

      <ControlPlaneSecretModal
        open={modalAction !== null}
        title={modalAction === "config" ? "Confirm configuration change" : "Confirm health probe"}
        description="Enter the Control Plane secret to authorize this action."
        confirmLabel={modalAction === "config" ? "Save threshold" : "Run probe"}
        busy={modalBusy}
        onClose={() => setModalAction(null)}
        onConfirm={handleModalConfirm}
      />
    </div>
  );
}
