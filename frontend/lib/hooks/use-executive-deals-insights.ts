"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import {
  computeLedgerInsights,
  subscribeToLedgerDeals,
  type LedgerDeal,
} from "@/lib/deals";

export { EMPTY_LEDGER_INSIGHTS } from "@/lib/deals";

export function useExecutiveDealsInsights() {
  const { claims, user } = useAuth();
  const [deals, setDeals] = useState<LedgerDeal[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!claims?.tenantId || !user) {
      setDeals([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsubscribe = subscribeToLedgerDeals(
      claims.tenantId,
      (next) => {
        setDeals(next);
        setLoading(false);
      },
      () => {
        setDeals([]);
        setLoading(false);
      }
    );

    return unsubscribe;
  }, [claims?.tenantId, user]);

  const insights = useMemo(() => computeLedgerInsights(deals), [deals]);

  return { insights, loading };
}
