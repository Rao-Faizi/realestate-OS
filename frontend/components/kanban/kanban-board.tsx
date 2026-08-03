"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { IconPipeline } from "@/components/icons/nav-icons";
import { useAuth } from "@/lib/auth-context";
import {
  PIPELINE_STAGES,
  subscribeToLeads,
  updateLeadStage,
  type Lead,
  type PipelineStage,
} from "@/lib/leads";
import { formatBudget, useTenant } from "@/lib/tenant-context";
import { computePipelineMetrics } from "@/lib/lead-intelligence";
import { KanbanColumn } from "./kanban-column";
import { KanbanToolbar } from "./kanban-toolbar";
import { LeadCard } from "./lead-card";
import { PipelineMetricsRow } from "./pipeline-metrics";

function columnDomId(stage: PipelineStage): string {
  return `kanban-column-${stage.replace(/\s+/g, "-").toLowerCase()}`;
}

function isPipelineStage(value: unknown): value is PipelineStage {
  return typeof value === "string" && PIPELINE_STAGES.includes(value as PipelineStage);
}

function matchesSearch(lead: Lead, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const name = lead.contact_info?.name?.toLowerCase() ?? "";
  const phone = lead.phone_number?.toLowerCase() ?? "";
  const city = lead.contact_info?.city?.toLowerCase() ?? "";
  return name.includes(q) || phone.includes(q) || city.includes(q);
}

function KanbanSkeleton() {
  return (
    <div className="flex flex-1 gap-4 overflow-hidden p-4 lg:p-6">
      {[0, 1, 2, 3, 4].map((i) => (
        <div
          key={i}
          className="h-full w-72 shrink-0 animate-pulse rounded-xl border border-[var(--border)] bg-[var(--surface)]"
        />
      ))}
    </div>
  );
}

function EmptyColumnHint() {
  return (
    <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-[var(--border)] bg-slate-50/80 px-2 py-5 text-center dark:bg-slate-900/40 lg:py-4">
      <IconPipeline />
      <p className="mt-1 text-[10px] font-medium text-[var(--text-disabled)]">Drop here</p>
    </div>
  );
}

export function KanbanBoard() {
  const { user, claims } = useAuth();
  const tenant = useTenant();

  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeStage, setActiveStage] = useState<PipelineStage>("New");
  const [activeLeadId, setActiveLeadId] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } })
  );

  useEffect(() => {
    if (!user || !claims) return;
    const unsubscribe = subscribeToLeads(
      claims,
      user.uid,
      (nextLeads) => {
        setLeads(nextLeads);
        setLoading(false);
        setError(null);
      },
      () => {
        setLoading(false);
        setError("Unable to load leads right now. Please try again shortly.");
      }
    );
    return unsubscribe;
  }, [user, claims]);

  const filteredLeads = useMemo(
    () => leads.filter((lead) => matchesSearch(lead, search)),
    [leads, search]
  );

  const byStage = useMemo(() => {
    const groups = Object.fromEntries(
      PIPELINE_STAGES.map((stage) => [stage, [] as Lead[]])
    ) as Record<PipelineStage, Lead[]>;
    for (const lead of filteredLeads) {
      const stage = PIPELINE_STAGES.includes(lead.pipeline_status)
        ? lead.pipeline_status
        : "New";
      groups[stage].push(lead);
    }
    return groups;
  }, [filteredLeads]);

  const counts = useMemo(() => {
    const c = Object.fromEntries(
      PIPELINE_STAGES.map((s) => [s, 0])
    ) as Record<PipelineStage, number>;
    for (const lead of leads) {
      const stage = PIPELINE_STAGES.includes(lead.pipeline_status)
        ? lead.pipeline_status
        : "New";
      c[stage] += 1;
    }
    return c;
  }, [leads]);

  const pipelineMetrics = useMemo(() => computePipelineMetrics(leads), [leads]);

  const activeLead = useMemo(
    () => (activeLeadId ? leads.find((l) => l.lead_id === activeLeadId) : null),
    [activeLeadId, leads]
  );

  const moveLead = useCallback(
    async (leadId: string, stage: PipelineStage) => {
      const lead = leads.find((l) => l.lead_id === leadId);
      if (!lead || lead.pipeline_status === stage) return;
      try {
        await updateLeadStage(leadId, stage);
        setError(null);
      } catch {
        setError("Couldn't move the lead. Check your permissions and try again.");
      }
    },
    [leads]
  );

  function scrollToStage(stage: PipelineStage) {
    setActiveStage(stage);
    document.getElementById(columnDomId(stage))?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "center",
    });
  }

  function handleDragStart(event: DragStartEvent) {
    setActiveLeadId(String(event.active.id));
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveLeadId(null);
    const { active, over } = event;
    if (!over || !isPipelineStage(over.id)) return;
    void moveLead(String(active.id), over.id);
  }

  if (loading) {
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="h-16 shrink-0 animate-pulse border-b border-[var(--border)] bg-[var(--surface)]" />
        <KanbanSkeleton />
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <KanbanToolbar
        leads={leads}
        search={search}
        onSearchChange={setSearch}
        activeStage={activeStage}
        onStageClick={scrollToStage}
        counts={counts}
      />

      <div className="shrink-0 px-3 lg:px-4">
        <PipelineMetricsRow metrics={pipelineMetrics} />
      </div>

      {error && (
        <p
          role="alert"
          className="mx-4 mt-3 shrink-0 rounded-lg bg-[var(--error-bg)] px-3 py-2 text-xs text-[var(--error-text)] lg:mx-6"
        >
          {error}
        </p>
      )}

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setActiveLeadId(null)}
      >
        <div className="flex min-h-0 flex-1 snap-x snap-mandatory gap-3 overflow-x-auto overflow-y-hidden p-3 lg:grid lg:grid-cols-5 lg:gap-2.5 lg:overflow-hidden lg:snap-none lg:p-4 xl:gap-3">
          {PIPELINE_STAGES.map((stage) => (
            <KanbanColumn key={stage} stage={stage} count={byStage[stage].length}>
              {byStage[stage].map((lead) => (
                <LeadCard
                  key={lead.lead_id}
                  lead={lead}
                  budgetLabel={formatBudget(lead.budget, tenant?.currency)}
                />
              ))}
              {byStage[stage].length === 0 && <EmptyColumnHint />}
            </KanbanColumn>
          ))}
        </div>

        <DragOverlay dropAnimation={{ duration: 200, easing: "ease-out" }}>
          {activeLead ? (
            <LeadCard
              lead={activeLead}
              budgetLabel={formatBudget(activeLead.budget, tenant?.currency)}
              isDragOverlay
            />
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
