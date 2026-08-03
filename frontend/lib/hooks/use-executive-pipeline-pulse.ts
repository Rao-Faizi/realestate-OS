"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { subscribeToLeads, type Lead } from "@/lib/leads";

export interface PipelineSummary {
  totalLeads: number;
  closedLeads: number;
}

export const EMPTY_PIPELINE_SUMMARY: PipelineSummary = {
  totalLeads: 0,
  closedLeads: 0,
};

export function useExecutivePipelinePulse() {
  const { claims, user } = useAuth();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!claims?.tenantId || !user) {
      setLeads([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsubscribe = subscribeToLeads(
      claims,
      user.uid,
      (next) => {
        setLeads(next);
        setLoading(false);
      },
      () => {
        setLeads([]);
        setLoading(false);
      }
    );

    return unsubscribe;
  }, [claims, user]);

  const summary = useMemo<PipelineSummary>(() => {
    const closedLeads = leads.filter((lead) => lead.pipeline_status === "Closed").length;
    return {
      totalLeads: leads.length,
      closedLeads,
    };
  }, [leads]);

  return { summary, loading };
}
