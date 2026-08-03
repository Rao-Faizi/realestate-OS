"use client";

/**
 * Human Handoff split view (FTLD Ticket 6, FeSD Section 2).
 * Desktop: lead details left, live chat right. Mobile: stacked.
 * Access follows Firestore rules — an Agent opening someone else's
 * lead gets a permission-denied snapshot, rendered as "record gone"
 * (SAD Section 4: no existence leakage).
 */

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { PageHeader } from "@/components/dashboard/page-header";
import { subscribeToLead, type Lead } from "@/lib/leads";
import { useTenant } from "@/lib/tenant-context";
import { LeadDetailsPanel } from "@/components/chat/lead-details-panel";
import { ChatPanel } from "@/components/chat/chat-panel";

const RECORD_GONE = "This record is no longer available or has been removed.";

export default function LeadDetailPage() {
  const params = useParams<{ leadId: string }>();
  const leadId = params.leadId;
  const tenant = useTenant();

  const [lead, setLead] = useState<Lead | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "gone">("loading");

  useEffect(() => {
    if (!leadId) return;
    const unsubscribe = subscribeToLead(
      leadId,
      (next) => {
        setLead(next);
        setStatus(next ? "ready" : "gone");
      },
      () => setStatus("gone")
    );
    return unsubscribe;
  }, [leadId]);

  return (
    <div className="mx-auto flex h-dvh min-h-0 w-full max-w-7xl flex-col gap-6">
      <PageHeader
        backHref="/dashboard"
        backLabel="Pipeline"
        description={tenant?.company_name ? `Tenant: ${tenant.company_name}` : undefined}
        icon="pipeline"
      />

      {status === "loading" && (
        <p className="text-sm text-[var(--text-medium)]">Loading…</p>
      )}

      {status === "gone" && (
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6 text-sm text-[var(--text-medium)]">
          {RECORD_GONE}
        </div>
      )}

      {status === "ready" && lead && (
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 md:grid-cols-[320px_minmax(0,1fr)]">
          <LeadDetailsPanel lead={lead} currency={tenant?.currency} />
          <ChatPanel leadId={lead.lead_id} />
        </div>
      )}
    </div>
  );
}
