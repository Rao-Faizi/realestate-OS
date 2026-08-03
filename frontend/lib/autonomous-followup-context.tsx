"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  buildAutoPilotDisengagedLog,
  buildAutoPilotEngagedLog,
  ENGINE_SCAN_INTERVAL_MS,
  scanGhostLeads,
  simulateAutonomousSweep,
  type AutoContactRecord,
  type AutomationLogEntry,
} from "@/lib/autonomous-followup-engine";

interface AutonomousFollowUpContextValue {
  autoPilotEnabled: boolean;
  setAutoPilotEnabled: (enabled: boolean) => void;
  logs: AutomationLogEntry[];
  autoContactedById: Record<string, AutoContactRecord>;
  isScanning: boolean;
  isAutoContacted: (leadId: string) => boolean;
  getAutoContactRecord: (leadId: string) => AutoContactRecord | undefined;
}

const AutonomousFollowUpContext = createContext<AutonomousFollowUpContextValue | null>(null);

const MAX_LOG_ENTRIES = 80;

export function AutonomousFollowUpProvider({ children }: { children: ReactNode }) {
  const [autoPilotEnabled, setAutoPilotEnabledState] = useState(true);
  const [logs, setLogs] = useState<AutomationLogEntry[]>([]);
  const [autoContactedById, setAutoContactedById] = useState<Record<string, AutoContactRecord>>({});
  const [isScanning, setIsScanning] = useState(false);
  const contactedRef = useRef<Set<string>>(new Set());
  const bootstrappedRef = useRef(false);

  const appendLogs = useCallback((entries: AutomationLogEntry[]) => {
    if (entries.length === 0) return;
    setLogs((prev) => [...entries, ...prev].slice(0, MAX_LOG_ENTRIES));
  }, []);

  const applySweepResult = useCallback(
    (result: ReturnType<typeof simulateAutonomousSweep>) => {
      if (result.records.length === 0) return;

      setAutoContactedById((prev) => {
        const next = { ...prev };
        for (const record of result.records) {
          next[record.leadId] = record;
          contactedRef.current.add(record.leadId);
        }
        return next;
      });
      appendLogs(result.logs);
    },
    [appendLogs]
  );

  const runSweep = useCallback(async () => {
    const ghostLeads = scanGhostLeads();
    const pending = ghostLeads.filter((lead) => !contactedRef.current.has(lead.id));
    if (pending.length === 0) return;

    setIsScanning(true);
    await new Promise((resolve) => window.setTimeout(resolve, 600));

    applySweepResult(simulateAutonomousSweep(ghostLeads, contactedRef.current));
    setIsScanning(false);
  }, [applySweepResult]);

  useEffect(() => {
    if (bootstrappedRef.current) return;
    bootstrappedRef.current = true;

    if (!autoPilotEnabled) return;

    appendLogs([buildAutoPilotEngagedLog()]);
    void runSweep();
  }, [appendLogs, autoPilotEnabled, runSweep]);

  useEffect(() => {
    if (!autoPilotEnabled) return;

    const timer = window.setInterval(() => {
      void runSweep();
    }, ENGINE_SCAN_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [autoPilotEnabled, runSweep]);

  const setAutoPilotEnabled = useCallback(
    (enabled: boolean) => {
      setAutoPilotEnabledState(enabled);
      appendLogs([enabled ? buildAutoPilotEngagedLog() : buildAutoPilotDisengagedLog()]);
      if (enabled) {
        void runSweep();
      }
    },
    [appendLogs, runSweep]
  );

  const isAutoContacted = useCallback(
    (leadId: string) => Boolean(autoContactedById[leadId]),
    [autoContactedById]
  );

  const getAutoContactRecord = useCallback(
    (leadId: string) => autoContactedById[leadId],
    [autoContactedById]
  );

  const value = useMemo(
    () => ({
      autoPilotEnabled,
      setAutoPilotEnabled,
      logs,
      autoContactedById,
      isScanning,
      isAutoContacted,
      getAutoContactRecord,
    }),
    [
      autoPilotEnabled,
      setAutoPilotEnabled,
      logs,
      autoContactedById,
      isScanning,
      isAutoContacted,
      getAutoContactRecord,
    ]
  );

  return (
    <AutonomousFollowUpContext.Provider value={value}>
      {children}
    </AutonomousFollowUpContext.Provider>
  );
}

export function useAutonomousFollowUp(): AutonomousFollowUpContextValue {
  const ctx = useContext(AutonomousFollowUpContext);
  if (!ctx) {
    throw new Error("useAutonomousFollowUp must be used within AutonomousFollowUpProvider");
  }
  return ctx;
}
