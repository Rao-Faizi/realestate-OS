"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { subscribeToProperties, type Property } from "@/lib/properties";

export interface PropertyInventoryInsights {
  availableCount: number;
  soldCount: number;
  totalCount: number;
}

export const EMPTY_PROPERTY_INVENTORY: PropertyInventoryInsights = {
  availableCount: 0,
  soldCount: 0,
  totalCount: 0,
};

export function useExecutivePropertyInventory() {
  const { claims, user } = useAuth();
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!claims?.tenantId || !user) {
      setProperties([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsubscribe = subscribeToProperties(
      claims.tenantId,
      (next) => {
        setProperties(next);
        setLoading(false);
      },
      () => {
        setProperties([]);
        setLoading(false);
      }
    );

    return unsubscribe;
  }, [claims?.tenantId, user]);

  const inventory = useMemo<PropertyInventoryInsights>(() => {
    const availableCount = properties.filter((p) => p.status === "Available").length;
    const soldCount = properties.filter((p) => p.status === "Sold").length;
    return {
      availableCount,
      soldCount,
      totalCount: properties.length,
    };
  }, [properties]);

  return { inventory, loading };
}
