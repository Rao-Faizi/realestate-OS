"use client";

import { useMemo } from "react";
import { useDraggable } from "@dnd-kit/core";
import { MessageCircle } from "lucide-react";
import { DealHealthBadge } from "@/components/leads/deal-health-badge";
import { IconGrip, IconLocation, IconPhone } from "@/components/icons/nav-icons";
import {
  aiScoreBadgeClass,
  aiScoreTier,
  computeAiMatchScore,
  formatWhatsAppActivity,
} from "@/lib/lead-intelligence";
import { useLeadDrawer } from "@/lib/lead-drawer-context";
import { computePipelineDealHealth } from "@/lib/pipeline-deal-health-demo";
import type { Lead, LeadClassification } from "@/lib/leads";

const CLASSIFICATION_TEXT: Record<LeadClassification, string> = {
  VIP: "text-[var(--color-accent)]",
  Hot: "text-[var(--error-text)]",
  Warm: "text-[var(--warning-text)]",
  Cold: "text-[var(--info-text)]",
};

function agentInitials(agentId: string | null): string | null {
  if (!agentId) return null;
  return agentId.slice(0, 2).toUpperCase();
}

function AiScoreBadge({ score }: { score: number }) {
  const tier = aiScoreTier(score);
  return (
    <span
      className={`inline-flex h-5 min-w-[1.25rem] shrink-0 items-center justify-center rounded-full px-1.5 text-[9px] font-bold tabular-nums ring-1 ${aiScoreBadgeClass(tier)}`}
      title="AI match score"
    >
      {score}
    </span>
  );
}

interface LeadCardContentProps {
  lead: Lead;
  budgetLabel: string | null;
  compact?: boolean;
  isOverlay?: boolean;
}

export function LeadCardContent({
  lead,
  budgetLabel,
  compact = false,
  isOverlay = false,
}: LeadCardContentProps) {
  const aiScore = useMemo(() => computeAiMatchScore(lead), [lead]);
  const dealHealth = useMemo(() => computePipelineDealHealth(lead), [lead]);
  const initials = agentInitials(lead.assigned_agent_id);
  const displayName = lead.contact_info?.name || "Unknown lead";
  const phone = lead.contact_info?.phone || lead.phone_number;
  const city = lead.contact_info?.city;
  const hasTags =
    lead.classification ||
    lead.intent ||
    lead.is_urgent ||
    lead.last_offer_verdict === "Serious";

  return (
    <>
      <div className="flex items-start justify-between gap-1.5">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-[var(--text-high)]">{displayName}</p>
          {(phone || city) && (
            <p className="mt-0.5 truncate text-[10px] text-[var(--text-medium)]">
              {phone && (
                <span className="inline-flex items-center gap-0.5">
                  {!compact && <IconPhone />}
                  {phone}
                </span>
              )}
              {phone && city && <span className="mx-1 text-[var(--text-disabled)]">·</span>}
              {city && (
                <span className="inline-flex items-center gap-0.5">
                  {!compact && <IconLocation />}
                  {city}
                </span>
              )}
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {initials && !isOverlay && (
            <span
              className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--color-primary)]/12 text-[8px] font-bold text-[var(--color-primary)]"
              title="Assigned agent"
            >
              {initials}
            </span>
          )}
          <AiScoreBadge score={aiScore} />
        </div>
      </div>

      {hasTags && (
        <p className="mt-1 flex flex-wrap items-center gap-x-1 gap-y-0 text-[9px] leading-tight">
          {lead.classification && (
            <span className={`font-semibold uppercase tracking-wide ${CLASSIFICATION_TEXT[lead.classification]}`}>
              {lead.classification}
            </span>
          )}
          {lead.intent && (
            <>
              {lead.classification && <span className="text-[var(--text-disabled)]">·</span>}
              <span className="font-medium uppercase tracking-wide text-[var(--text-medium)]">
                {lead.intent}
              </span>
            </>
          )}
          {lead.is_urgent && (
            <>
              <span className="text-[var(--text-disabled)]">·</span>
              <span className="font-semibold text-[var(--error-text)]">Urgent</span>
            </>
          )}
          {lead.last_offer_verdict === "Serious" && (
            <>
              <span className="text-[var(--text-disabled)]">·</span>
              <span className="font-medium text-[var(--success-text)]">Serious</span>
            </>
          )}
        </p>
      )}

      {budgetLabel && (
        <p className="mt-1 truncate text-right font-mono text-[10px] font-medium text-[var(--text-high)]">
          {budgetLabel}
        </p>
      )}

      <p className="mt-1 truncate text-[9px] text-[var(--text-disabled)]">
        {formatWhatsAppActivity(lead)}
      </p>

      <div className="mt-2 flex justify-end" onClick={(e) => e.stopPropagation()}>
        <DealHealthBadge
          score={dealHealth.dealHealthScore}
          insight={dealHealth.dealHealthInsight}
          compact
        />
      </div>
    </>
  );
}

interface LeadCardProps {
  lead: Lead;
  budgetLabel: string | null;
  isDragOverlay?: boolean;
}

export function LeadCard({ lead, budgetLabel, isDragOverlay = false }: LeadCardProps) {
  const { openFromPipelineLead } = useLeadDrawer();
  const aiScore = useMemo(() => computeAiMatchScore(lead), [lead]);
  const isPriority = aiScore > 85;

  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: lead.lead_id,
    disabled: isDragOverlay,
  });

  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined;

  const priorityBorder = isPriority ? "border-l-2 border-l-green-500" : "border";

  if (isDragOverlay) {
    return (
      <div
        className={`w-56 cursor-grabbing rounded-lg bg-[var(--surface)] p-2.5 shadow-xl ring-2 ring-[var(--color-primary)]/25 ${priorityBorder} ${
          isPriority ? "border-y border-r border-[var(--color-primary)]" : "border border-[var(--color-primary)]"
        }`}
      >
        <LeadCardContent lead={lead} budgetLabel={budgetLabel} isOverlay compact />
      </div>
    );
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group rounded-lg bg-[var(--surface)] transition-all ${priorityBorder} ${
        isPriority
          ? "border-y border-r border-[var(--border)] shadow-[inset_3px_0_12px_-4px_rgba(34,197,94,0.35)]"
          : "border border-[var(--border)]"
      } ${
        isDragging
          ? "scale-[0.98] border-dashed opacity-35"
          : "hover:border-[var(--color-primary)]/40 hover:shadow-sm"
      }`}
    >
      <div className="flex items-stretch">
        <button
          type="button"
          {...listeners}
          {...attributes}
          aria-label={`Drag ${lead.contact_info?.name || lead.phone_number}`}
          className="flex w-6 shrink-0 touch-none cursor-grab items-center justify-center rounded-l-lg text-[var(--text-disabled)] opacity-0 transition group-hover:opacity-100 hover:bg-[var(--background)] hover:text-[var(--text-medium)] active:cursor-grabbing sm:opacity-100 lg:w-5"
        >
          <IconGrip />
        </button>

        <button
          type="button"
          onClick={() => openFromPipelineLead(lead)}
          className="min-w-0 flex-1 p-2 pl-0.5 text-left"
        >
          <LeadCardContent lead={lead} budgetLabel={budgetLabel} compact />
        </button>

        <button
          type="button"
          onClick={() => openFromPipelineLead(lead)}
          aria-label={`Open WhatsApp CRM for ${lead.contact_info?.name || lead.phone_number}`}
          className="mr-1.5 flex shrink-0 items-center self-center rounded-lg p-1.5 text-emerald-500/70 opacity-0 transition group-hover:opacity-100 hover:bg-emerald-500/10 hover:text-emerald-400"
        >
          <MessageCircle className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
