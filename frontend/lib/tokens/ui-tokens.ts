/**
 * Shared UI class tokens — light mode defaults with `.dark` overrides.
 * Import from here or via `@/components/dashboard/dashboard-panel-styles`.
 */

/** Premium glass / bento card shell */
export const GLASS_PANEL =
  "relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white text-slate-900 shadow-sm transition-all duration-300 hover:border-purple-500/30 dark:border-slate-800/40 dark:bg-slate-950/40 dark:text-white dark:shadow-2xl dark:backdrop-blur-xl dark:hover:border-purple-500/20";

export const GLASS_PANEL_GLOW =
  "pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(168,85,247,0.06),transparent_58%)] dark:bg-[radial-gradient(ellipse_at_top_right,rgba(168,85,247,0.09),transparent_58%)]";

export const GLASS_PANEL_GLOW_EMERALD =
  "pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(52,211,153,0.05),transparent_55%)] dark:bg-[radial-gradient(ellipse_at_top_left,rgba(52,211,153,0.07),transparent_55%)]";

export const GLASS_PANEL_GLOW_CYAN =
  "pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(34,211,238,0.05),transparent_55%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(34,211,238,0.08),transparent_55%)]";

/** Inner metric / inventory sub-tile */
export const INNER_TILE =
  "rounded-xl border border-slate-200/80 bg-slate-50/90 dark:border-slate-800/50 dark:bg-slate-950/30";

/** Section label (uppercase micro-heading) */
export const SECTION_LABEL =
  "text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400";

/** Page title — visible heading */
export const PAGE_TITLE =
  "text-xl font-extrabold tracking-tight text-slate-900 dark:text-white lg:text-2xl";

/** Ultra-faint decorative background watermark behind page headers */
export const PAGE_WATERMARK =
  "pointer-events-none absolute -z-10 select-none whitespace-nowrap font-black tracking-tight text-slate-400 opacity-[0.03] dark:text-slate-800/10 dark:opacity-100";

/** Large gradient financial figure */
export const FINANCIAL_VALUE =
  "truncate font-extrabold text-2xl tracking-tight sm:text-3xl bg-gradient-to-r from-slate-900 via-slate-700 to-slate-500 bg-clip-text text-transparent dark:from-white dark:via-slate-200 dark:to-slate-400";

export const METRIC_SUB_LABEL =
  "truncate text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-500";

export const METRIC_SUB_VALUE =
  "min-w-0 truncate text-lg font-bold tracking-tight text-slate-800 dark:text-slate-100";

/** Text inputs & search bars */
export const INPUT_FIELD =
  "rounded-lg border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-purple-500/40 focus:ring-1 focus:ring-purple-500/25 dark:border-slate-800 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500";

export const INPUT_FIELD_XL =
  "rounded-xl border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-purple-500/40 focus:ring-1 focus:ring-purple-500/25 dark:border-slate-800/60 dark:bg-slate-950/50 dark:text-slate-200 dark:placeholder:text-slate-500";

/** Code / terminal / activity log panels */
export const TERMINAL_PANEL =
  "overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800 dark:border-slate-800/80 dark:bg-slate-950/60 dark:text-emerald-400";

/** Standard content panel (settings, automation, etc.) */
export const PANEL_CARD =
  "rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900/40 dark:backdrop-blur-sm";

/** Tab bar container (Deals, Settings) */
export const TAB_BAR =
  "inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white p-1 shadow-sm dark:border-slate-800/60 dark:bg-slate-950/50 dark:backdrop-blur-md";

/** Modal / drawer shell */
export const MODAL_SHELL =
  "flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-white/10 dark:bg-slate-950/75 dark:shadow-[0_24px_80px_rgba(0,0,0,0.55)] dark:backdrop-blur-xl";

/** Data table container */
export const TABLE_CONTAINER =
  "overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950";

/** Kanban column drop zone */
export const KANBAN_DROP_ZONE = "bg-slate-50/80 dark:bg-slate-900/40";

/** Tooltip / popover on light backgrounds */
export const TOOLTIP_PANEL =
  "rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] leading-snug text-slate-700 shadow-lg dark:border-white/10 dark:bg-slate-950/90 dark:text-slate-200 dark:shadow-[0_8px_32px_rgba(0,0,0,0.5)] dark:backdrop-blur-md";

/** Screen-bounded executive dashboard shell */
export const EXECUTIVE_DASHBOARD_SHELL =
  "box-border flex h-[calc(100vh-4rem)] min-h-[calc(100vh-4rem)] flex-col gap-4 overflow-y-auto px-3 py-4 lg:overflow-hidden lg:px-6";

export const EXECUTIVE_DASHBOARD_ROW =
  "min-h-0 shrink-0 lg:h-[calc((100vh-4rem-3rem)/2)] lg:max-h-[calc((100vh-4rem-3rem)/2)]";

export const EXECUTIVE_DASHBOARD_CARD =
  "relative flex h-full min-h-0 flex-col overflow-hidden p-4 sm:p-5";

export const TOP_DECK_CARD = EXECUTIVE_DASHBOARD_CARD;
