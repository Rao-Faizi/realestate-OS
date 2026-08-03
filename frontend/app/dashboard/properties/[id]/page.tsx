"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { PropertyDetailView } from "@/components/properties/property-detail-view";
import { useAuth } from "@/lib/auth-context";
import { enrichPropertyDetail } from "@/lib/property-detail-enrichment";
import { getFallbackPropertyById } from "@/lib/properties-fallback";
import { subscribeToProperty, type Property } from "@/lib/properties";
import { useTenant } from "@/lib/tenant-context";

export default function PropertyDetailPage() {
  const params = useParams<{ id: string }>();
  const propertyId = params.id;
  const { claims } = useAuth();
  const tenant = useTenant();

  const [property, setProperty] = useState<Property | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!propertyId || !claims) return;

    const unsubscribe = subscribeToProperty(
      propertyId,
      claims.tenantId,
      (next) => {
        setProperty(next);
        setNotFound(!next);
        setLoading(false);
      },
      () => {
        const fallback = getFallbackPropertyById(propertyId, claims.tenantId);
        if (fallback) {
          setProperty(fallback);
          setNotFound(false);
        } else {
          setNotFound(true);
        }
        setLoading(false);
      }
    );
    return unsubscribe;
  }, [propertyId, claims]);

  const detail = useMemo(() => {
    if (!property) return null;
    return enrichPropertyDetail(property);
  }, [property]);

  if (loading) {
    return (
      <div className="h-full min-h-0 w-full overflow-y-auto pb-12">
        <div className="h-[60vh] animate-pulse bg-slate-200 dark:bg-slate-900" />
        <div className="mx-auto max-w-7xl space-y-4 px-4 py-8 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-24 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-900/60" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (notFound || !property) {
    return (
      <div className="flex h-full min-h-0 w-full items-center justify-center overflow-y-auto pb-12">
        <div className="mx-auto max-w-lg px-4 py-24 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-400">This listing is unavailable or has been removed.</p>
          <Link
            href="/dashboard/properties"
            className="mt-4 inline-flex text-sm font-medium text-purple-400 hover:text-purple-300"
          >
            ← Back to Property Catalog
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full min-h-0 w-full overflow-y-auto pb-12">
      <PropertyDetailView
        property={property}
        detail={detail!}
        currency={tenant?.currency}
      />
    </div>
  );
}
