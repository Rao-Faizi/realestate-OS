"use client";

import {
  GLASS_PANEL,
  GLASS_PANEL_GLOW_CYAN,
  EXECUTIVE_DASHBOARD_CARD,
  INNER_TILE,
  SECTION_LABEL,
} from "@/components/dashboard/dashboard-panel-styles";
import {
  EMPTY_AI_CHAT_PULSE,
  useExecutiveAiChatPulse,
  type AiChatPulseInsights,
} from "@/lib/hooks/use-executive-ai-chat-pulse";

function MicroMetric({
  label,
  value,
  loading,
  liveDot = false,
}: {
  label: string;
  value: string;
  loading: boolean;
  liveDot?: boolean;
}) {
  return (
    <div className={`flex min-h-0 flex-1 items-center justify-between gap-2 ${INNER_TILE} px-3 py-2.5 sm:px-4`}>
      <p className="truncate text-[10px] font-bold uppercase tracking-widest text-slate-500">
        {label}
      </p>
      <div className="flex shrink-0 items-center gap-1.5">
        {liveDot && (
          <span
            className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-cyan-400 shadow-[0_0_6px_rgba(34,211,238,0.85)]"
            aria-hidden
          />
        )}
        <p
          className={`text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl dark:text-white ${
            loading ? "animate-pulse opacity-70" : ""
          }`}
        >
          {loading ? "—" : value}
        </p>
      </div>
    </div>
  );
}

export function AiConversationPulseCard(
  {
    insights: insightsProp,
    loading: loadingProp,
  }: {
    insights?: AiChatPulseInsights;
    loading?: boolean;
  } = {}
) {
  const hook = useExecutiveAiChatPulse();
  const insights = insightsProp ?? hook.insights ?? EMPTY_AI_CHAT_PULSE;
  const loading = loadingProp ?? hook.loading;

  const totalChats = insights.totalHandledChats.toLocaleString("en-PK");
  const activeSessions = `${insights.activeAiSessions} Live`;

  return (
    <article className={`${GLASS_PANEL} ${EXECUTIVE_DASHBOARD_CARD}`}>
      <div aria-hidden className={GLASS_PANEL_GLOW_CYAN} />

      <p className={`relative z-[1] shrink-0 ${SECTION_LABEL}`}>AI Conversation Pulse</p>

      <div className="relative z-[1] mt-3 flex min-h-0 flex-1 flex-col justify-evenly gap-3">
        <MicroMetric label="Total Handled Chats" value={totalChats} loading={loading} />
        <MicroMetric
          label="Active AI Sessions"
          value={activeSessions}
          loading={loading}
          liveDot
        />
      </div>
    </article>
  );
}
