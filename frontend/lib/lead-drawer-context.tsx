"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { LeadDrawerData } from "@/lib/lead-drawer-demo";
import {
  leadDrawerFromGridRow,
  leadDrawerFromPipelineLead,
} from "@/lib/lead-drawer-demo";
import type { LeadGridRow } from "@/lib/leads-grid-demo";
import type { Lead } from "@/lib/leads";

interface LeadDrawerContextValue {
  open: boolean;
  lead: LeadDrawerData | null;
  openDrawer: (lead: LeadDrawerData) => void;
  openFromGridRow: (row: LeadGridRow, options?: { iceBreaker?: boolean }) => void;
  openFromPipelineLead: (lead: Lead) => void;
  closeDrawer: () => void;
}

const LeadDrawerContext = createContext<LeadDrawerContextValue | null>(null);

export function LeadDrawerProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [lead, setLead] = useState<LeadDrawerData | null>(null);

  const openDrawer = useCallback((next: LeadDrawerData) => {
    setLead(next);
    setOpen(true);
  }, []);

  const openFromGridRow = useCallback(
    (row: LeadGridRow, options?: { iceBreaker?: boolean }) =>
      openDrawer(leadDrawerFromGridRow(row, options)),
    [openDrawer]
  );

  const openFromPipelineLead = useCallback(
    (pipelineLead: Lead) => openDrawer(leadDrawerFromPipelineLead(pipelineLead)),
    [openDrawer]
  );

  const closeDrawer = useCallback(() => {
    setOpen(false);
  }, []);

  const value = useMemo(
    () => ({
      open,
      lead,
      openDrawer,
      openFromGridRow,
      openFromPipelineLead,
      closeDrawer,
    }),
    [open, lead, openDrawer, openFromGridRow, openFromPipelineLead, closeDrawer]
  );

  return <LeadDrawerContext.Provider value={value}>{children}</LeadDrawerContext.Provider>;
}

export function useLeadDrawer(): LeadDrawerContextValue {
  const ctx = useContext(LeadDrawerContext);
  if (!ctx) {
    throw new Error("useLeadDrawer must be used within LeadDrawerProvider");
  }
  return ctx;
}
