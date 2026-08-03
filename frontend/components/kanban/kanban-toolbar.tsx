"use client";

import { IconSearch } from "@/components/icons/nav-icons";
import type { Lead } from "@/lib/leads";
import { STAGE_LABELS, PIPELINE_STAGES, type PipelineStage } from "@/lib/leads";
import { STAGE_THEME } from "@/lib/kanban-stages";

interface KanbanToolbarProps {
  leads: Lead[];
  search: string;
  onSearchChange: (value: string) => void;
  activeStage: PipelineStage;
  onStageClick: (stage: PipelineStage) => void;
  counts: Record<PipelineStage, number>;
}

export function KanbanToolbar({
  leads,
  search,
  onSearchChange,
  activeStage,
  onStageClick,
  counts,
}: KanbanToolbarProps) {
  const urgent = leads.filter((l) => l.is_urgent).length;
  const hot = leads.filter((l) => l.classification === "Hot" || l.classification === "VIP").length;

  return (
    <div className="mb-2 shrink-0 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2 lg:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-medium)]">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--background)] px-2.5 py-1 font-medium">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-primary)]" />
            {leads.length} leads
          </span>
          {urgent > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--error-bg)] px-2.5 py-1 font-semibold uppercase tracking-wide text-[var(--error-text)]">
              {urgent} urgent
            </span>
          )}
          {hot > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--warning-bg)] px-2.5 py-1 font-semibold uppercase tracking-wide text-[var(--warning-text)]">
              {hot} hot
            </span>
          )}
        </div>

        <label className="relative min-w-[12rem] flex-1 sm:max-w-xs">
          <span className="sr-only">Search leads</span>
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-disabled)]">
            <IconSearch />
          </span>
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search name or phone…"
            className="min-h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] py-2 pl-9 pr-3 text-sm text-[var(--text-high)] placeholder:text-[var(--text-disabled)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]/25"
          />
        </label>
      </div>

      <nav
        aria-label="Pipeline stages"
        className="mt-3 flex snap-x gap-2 overflow-x-auto pb-1 lg:hidden"
      >
        {PIPELINE_STAGES.map((stage) => {
          const theme = STAGE_THEME[stage];
          return (
            <button
              key={stage}
              type="button"
              onClick={() => onStageClick(stage)}
              className={`inline-flex min-h-9 shrink-0 snap-start items-center gap-2 rounded-full px-3 text-xs font-semibold transition ${
                activeStage === stage
                  ? "bg-[var(--color-primary)] text-white"
                  : "border border-[var(--border)] bg-[var(--background)] text-[var(--text-medium)]"
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${theme.dot}`} aria-hidden />
              {STAGE_LABELS[stage]}
              <span className="opacity-75">{counts[stage]}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
