"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { subscribeToLeads, type Lead } from "@/lib/leads";

export interface AiChatPulseInsights {
  totalHandledChats: number;
  activeAiSessions: number;
}

export const EMPTY_AI_CHAT_PULSE: AiChatPulseInsights = {
  totalHandledChats: 0,
  activeAiSessions: 0,
};

export function useExecutiveAiChatPulse() {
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

  const insights = useMemo<AiChatPulseInsights>(() => {
    const activeAiSessions = leads.filter(
      (lead) => lead.is_active && !lead.is_ai_paused
    ).length;

    return {
      totalHandledChats: leads.length,
      activeAiSessions,
    };
  }, [leads]);

  return { insights, loading };
}
