"use client";

import { PerformanceMatrix } from "@/components/dashboard/performance-matrix";
import { TodaysScheduledMeetingsCard } from "@/components/dashboard/todays-scheduled-meetings-card";
import { AiConversationPulseCard } from "@/components/dashboard/ai-conversation-pulse-card";
import { ExecutiveAnalyticsBento } from "@/components/dashboard/executive-analytics-bento";
import {
  EXECUTIVE_DASHBOARD_ROW,
  EXECUTIVE_DASHBOARD_SHELL,
} from "@/components/dashboard/dashboard-panel-styles";
import { useExecutiveDealsInsights } from "@/lib/hooks/use-executive-deals-insights";
import { useExecutivePipelinePulse } from "@/lib/hooks/use-executive-pipeline-pulse";
import { useExecutivePropertyInventory } from "@/lib/hooks/use-executive-property-inventory";
import { useTenant } from "@/lib/tenant-context";

export default function ExecutiveDashboardPage() {
  const { insights, loading: dealsLoading } = useExecutiveDealsInsights();
  const { summary: pipeline, loading: pipelineLoading } = useExecutivePipelinePulse();
  const { inventory, loading: inventoryLoading } = useExecutivePropertyInventory();
  const tenant = useTenant();

  const matrixLoading = dealsLoading || pipelineLoading;

  return (
    <div className={EXECUTIVE_DASHBOARD_SHELL}>
      {/* Row 1 — Metrics deck */}
      <div
        className={`grid grid-cols-1 gap-3 lg:grid-cols-3 lg:gap-4 lg:[&>*]:h-full lg:[&>*]:min-h-0 ${EXECUTIVE_DASHBOARD_ROW}`}
      >
        <PerformanceMatrix
          insights={insights}
          pipeline={pipeline}
          revenueTarget={tenant?.revenue_target}
          loading={matrixLoading}
        />
        <TodaysScheduledMeetingsCard />
        <AiConversationPulseCard />
      </div>

      {/* Row 2 — Operational deck (identical height to row 1 on desktop) */}
      <div className={`min-h-0 ${EXECUTIVE_DASHBOARD_ROW}`}>
        <ExecutiveAnalyticsBento
          className="h-full min-h-0"
          insights={insights}
          loading={dealsLoading}
          inventory={inventory}
          inventoryLoading={inventoryLoading}
        />
      </div>
    </div>
  );
}
