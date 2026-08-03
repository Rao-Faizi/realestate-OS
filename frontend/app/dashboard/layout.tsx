import type { ReactNode } from "react";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ProtectedRoute } from "@/components/shared/protected-route";
import { TenantProvider } from "@/lib/tenant-context";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <ProtectedRoute>
      <TenantProvider>
        <DashboardShell>{children}</DashboardShell>
      </TenantProvider>
    </ProtectedRoute>
  );
}
