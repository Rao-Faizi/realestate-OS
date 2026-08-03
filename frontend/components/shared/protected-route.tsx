"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";

/**
 * Gates dashboard routes: unauthenticated visitors (or accounts
 * lacking valid tenant_id/role claims) are sent to /login.
 */
export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, claims, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && (!user || !claims)) {
      router.replace("/login");
    }
  }, [user, claims, loading, router]);

  if (loading || !user || !claims) {
    return (
      <main className="flex flex-1 items-center justify-center">
        <p className="text-sm text-[var(--text-medium)]">Loading…</p>
      </main>
    );
  }

  return <>{children}</>;
}
