"use client";

import { useEffect, useRef } from "react";
import { Bot } from "lucide-react";
import { PANEL_CARD, TERMINAL_PANEL } from "@/lib/tokens/ui-tokens";
import { useAutonomousFollowUp } from "@/lib/autonomous-followup-context";

function logTone(kind: string): string {
  switch (kind) {
    case "scan":
      return "text-cyan-600 dark:text-cyan-400/90";
    case "alert":
      return "text-amber-600 dark:text-amber-400/90";
    case "dispatch":
      return "text-emerald-600 dark:text-emerald-400/90";
    default:
      return "text-slate-500 dark:text-slate-400";
  }
}

export function AutomationControlPanel() {
  const { autoPilotEnabled, setAutoPilotEnabled, logs, isScanning } = useAutonomousFollowUp();
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = 0;
  }, [logs]);

  return (
    <section className={`${PANEL_CARD} p-5 sm:p-6`}>
      <div className="flex flex-col gap-5 lg:flex-row lg:items-stretch lg:justify-between">
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-4 lg:max-w-md">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Bot className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 sm:text-lg dark:text-slate-100">
                Autonomous AI Follow-Up Daemon
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-500">
                Ghost-lead sweeps · WhatsApp ice-breaker dispatch · Live telemetry
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span className="relative flex h-2.5 w-2.5">
                {autoPilotEnabled && (
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
                )}
                <span
                  className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                    autoPilotEnabled ? "bg-emerald-500 shadow-[0_0_10px_rgba(52,211,153,0.8)] dark:bg-emerald-400" : "bg-slate-400 dark:bg-slate-600"
                  }`}
                />
              </span>
              {autoPilotEnabled ? "Daemon online" : "Daemon paused"}
              {isScanning && autoPilotEnabled && (
                <span className="text-emerald-600 dark:text-emerald-400/80">· scanning…</span>
              )}
            </span>

            <label className="inline-flex cursor-pointer items-center gap-3">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                AI Auto-Pilot Mode:{" "}
                <span className={autoPilotEnabled ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400 dark:text-slate-500"}>
                  {autoPilotEnabled ? "ACTIVE" : "OFF"}
                </span>
              </span>
              <span className="relative inline-flex h-6 w-11 shrink-0">
                <input
                  type="checkbox"
                  checked={autoPilotEnabled}
                  onChange={(e) => setAutoPilotEnabled(e.target.checked)}
                  className="peer sr-only"
                  aria-label="Toggle AI Auto-Pilot Mode"
                />
                <span className="absolute inset-0 rounded-full border border-slate-300 bg-slate-100 transition peer-checked:border-emerald-500/40 peer-checked:bg-emerald-100 dark:border-slate-700 dark:bg-slate-950/80 dark:peer-checked:bg-emerald-950/40" />
                <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-slate-400 shadow transition peer-checked:translate-x-5 peer-checked:bg-emerald-500 peer-checked:shadow-[0_0_12px_rgba(52,211,153,0.6)] dark:bg-slate-500 dark:peer-checked:bg-emerald-400" />
              </span>
            </label>
          </div>
        </div>

        <div className="min-w-0 flex-1 lg:max-w-xl">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Live Automation Activity Log
          </p>
          <div ref={logRef} className={`h-24 space-y-2 ${TERMINAL_PANEL}`}>
            {logs.length === 0 ? (
              <p className="text-slate-400 dark:text-slate-600">Awaiting daemon telemetry…</p>
            ) : (
              logs.map((entry) => (
                <p key={entry.id} className={`leading-relaxed ${logTone(entry.kind)}`}>
                  <span className="text-slate-400 dark:text-slate-600">[{entry.timestamp}]</span> {entry.message}
                </p>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
