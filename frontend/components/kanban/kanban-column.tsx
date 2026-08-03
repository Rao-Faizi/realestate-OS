"use client";

import { useDroppable } from "@dnd-kit/core";
import type { ReactNode } from "react";
import type { PipelineStage } from "@/lib/leads";
import { STAGE_LABELS } from "@/lib/leads";
import { STAGE_SHORT_LABELS, STAGE_THEME } from "@/lib/kanban-stages";

interface KanbanColumnProps {
  stage: PipelineStage;
  count: number;
  children: ReactNode;
}

export function KanbanColumn({ stage, count, children }: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  const theme = STAGE_THEME[stage];
  const fullLabel = STAGE_LABELS[stage];
  const shortLabel = STAGE_SHORT_LABELS[stage];

  return (
    <section
      id={`kanban-column-${stage.replace(/\s+/g, "-").toLowerCase()}`}
      aria-label={`${fullLabel} column`}
      className={`flex h-full min-h-0 min-w-0 flex-col overflow-hidden rounded-lg border shadow-sm transition-all lg:min-w-0 lg:flex-1 ${
        isOver
          ? "border-[var(--color-primary)] ring-2 ring-[var(--color-primary)]/30"
          : `border-[var(--border)] ${theme.headerBorder}`
      } ${theme.columnBg} w-[min(100%,16rem)] shrink-0 snap-center sm:w-[min(100%,17rem)] lg:w-auto`}
    >
      <header className="flex shrink-0 items-center justify-between border-b border-[var(--border)]/60 bg-[var(--surface)]/80 px-2.5 py-2 backdrop-blur-sm lg:px-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className={`h-2 w-2 shrink-0 rounded-full ${theme.dot}`} aria-hidden />
          <h3
            className="truncate text-xs font-semibold text-[var(--text-high)] lg:text-[11px] xl:text-xs"
            title={fullLabel}
          >
            <span className="lg:hidden">{fullLabel}</span>
            <span className="hidden lg:inline">{shortLabel}</span>
          </h3>
        </div>
        <span className="shrink-0 rounded-full bg-[var(--background)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--text-medium)]">
          {count}
        </span>
      </header>
      <div
        ref={setNodeRef}
        className={`scrollbar-premium flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto p-2 bg-slate-50/80 dark:bg-slate-900/40 ${
          isOver ? "bg-[var(--color-primary)]/5" : ""
        }`}
      >
        {children}
      </div>
    </section>
  );
}
