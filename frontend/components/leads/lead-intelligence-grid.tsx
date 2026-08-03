"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Download,
  Globe,
  MoreVertical,
  Search,
  UserPlus,
  Video,
  AlertCircle,
} from "lucide-react";
import { PremiumSelect } from "@/components/ui/premium-select";
import { INPUT_FIELD, TABLE_CONTAINER, TOOLTIP_PANEL } from "@/lib/tokens/ui-tokens";
import {
  DEMO_LEAD_ROWS,
  isGhostLead,
  type LeadGridRow,
  type LeadGridSource,
  type LeadGridStatus,
} from "@/lib/leads-grid-demo";
import { exportLeadsCsv } from "@/lib/export";
import { useLeadDrawer } from "@/lib/lead-drawer-context";
import { useAutonomousFollowUp } from "@/lib/autonomous-followup-context";
import { formatDispatchedAt, type AutoContactRecord } from "@/lib/autonomous-followup-engine";
import { DealHealthBadge } from "@/components/leads/deal-health-badge";
import { AutomationControlPanel } from "@/components/leads/automation-control-panel";

const STATUS_STYLES: Record<
  LeadGridStatus,
  { badge: string; glow: string }
> = {
  Hot: {
    badge: "bg-red-500/10 text-red-400 border-red-500/20 shadow-[0_0_12px_rgba(239,68,68,0.15)]",
    glow: "text-red-400",
  },
  Warm: {
    badge: "bg-orange-500/10 text-orange-400 border-orange-500/20 shadow-[0_0_12px_rgba(249,115,22,0.12)]",
    glow: "text-orange-400",
  },
  Cold: {
    badge: "bg-blue-500/10 text-blue-400 border-blue-500/20 shadow-[0_0_12px_rgba(59,130,246,0.12)]",
    glow: "text-blue-400",
  },
};

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function SourceIcon({ source }: { source: LeadGridSource }) {
  if (source === "TikTok") return <Video className="h-3.5 w-3.5 text-pink-400" aria-hidden />;
  if (source === "Website") return <Globe className="h-3.5 w-3.5 text-cyan-400" aria-hidden />;
  return <UserPlus className="h-3.5 w-3.5 text-slate-400" aria-hidden />;
}

function AiScoreCell({ score }: { score: number }) {
  const high = score >= 90;
  return (
    <div className="flex min-w-[7rem] items-center gap-2">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
        <div
          className={`h-full rounded-full transition-all ${
            high
              ? "bg-gradient-to-r from-purple-500 to-violet-400 shadow-[0_0_8px_rgba(139,92,246,0.5)]"
              : "bg-indigo-500/70"
          }`}
          style={{ width: `${score}%` }}
        />
      </div>
      <span
        className={`shrink-0 text-xs font-semibold tabular-nums ${
          high ? "text-purple-600 dark:text-purple-300" : "text-slate-500 dark:text-slate-400"
        }`}
      >
        {score}%
      </span>
    </div>
  );
}

const FILTER_TRIGGER = `${INPUT_FIELD} flex h-9 w-full items-center justify-between gap-2 px-3 text-xs font-medium backdrop-blur-sm hover:border-slate-300 dark:hover:border-slate-700`;

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div className="min-w-[8.5rem] flex-1 sm:flex-none">
      <span className="sr-only">{label}</span>
      <PremiumSelect
        ariaLabel={label}
        value={value}
        onChange={onChange}
        options={options}
        triggerClassName={FILTER_TRIGGER}
      />
    </div>
  );
}

export function LeadIntelligenceGrid() {
  const { openFromGridRow } = useLeadDrawer();
  const { isAutoContacted, getAutoContactRecord } = useAutonomousFollowUp();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [scoreFilter, setScoreFilter] = useState("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return DEMO_LEAD_ROWS.filter((row) => {
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      if (sourceFilter !== "all" && row.source !== sourceFilter) return false;
      if (scoreFilter === "90" && row.aiScore <= 90) return false;
      if (!q) return true;
      return (
        row.name.toLowerCase().includes(q) ||
        row.email.toLowerCase().includes(q) ||
        row.source.toLowerCase().includes(q)
      );
    });
  }, [search, statusFilter, sourceFilter, scoreFilter]);

  const allSelected = filtered.length > 0 && filtered.every((r) => selected.has(r.id));

  function toggleAll() {
    if (allSelected) {
      setSelected(new Set());
    } else {
      setSelected(new Set(filtered.map((r) => r.id)));
    }
  }

  function toggleRow(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleExport() {
    setExporting(true);
    try {
      const blob = await exportLeadsCsv();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "leads-export.csv";
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // Demo grid — export may fail without auth; silent for preview.
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="flex w-full flex-col gap-6">
      <AutomationControlPanel />

      {/* Header & action bar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            Lead Intelligence
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Total{" "}
            <span className="font-medium tabular-nums text-slate-700 dark:text-slate-300">
              {DEMO_LEAD_ROWS.length.toLocaleString()}
            </span>{" "}
            Leads
            {filtered.length !== DEMO_LEAD_ROWS.length && (
              <span className="text-slate-500">
                {" "}
                · {filtered.length} shown
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <label className="relative min-w-0 flex-1 sm:min-w-[14rem] sm:max-w-xs">
            <span className="sr-only">Search leads</span>
            <Search
              className="pointer-events-none absolute left-0 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
              aria-hidden
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search leads…"
              className={`w-full border-0 border-b border-slate-300 bg-transparent py-2.5 pl-7 pr-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-purple-500/60 focus:outline-none focus:ring-0 dark:border-slate-700 dark:text-white dark:placeholder:text-slate-500`}
            />
          </label>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleExport()}
              disabled={exporting}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-800/80"
            >
              <Download className="h-3.5 w-3.5" aria-hidden />
              Export CSV
            </button>
          </div>
        </div>
      </div>

      {/* Smart filters */}
      <div className="flex flex-wrap gap-2">
        <FilterSelect
          label="Lead status"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: "all", label: "Lead Status" },
            { value: "Hot", label: "Hot" },
            { value: "Warm", label: "Warm" },
            { value: "Cold", label: "Cold" },
          ]}
        />
        <FilterSelect
          label="Source"
          value={sourceFilter}
          onChange={setSourceFilter}
          options={[
            { value: "all", label: "Source" },
            { value: "TikTok", label: "TikTok" },
            { value: "Website", label: "Website" },
            { value: "Manual", label: "Manual" },
          ]}
        />
        <FilterSelect
          label="AI match score"
          value={scoreFilter}
          onChange={setScoreFilter}
          options={[
            { value: "all", label: "AI Match Score" },
            { value: "90", label: "> 90%" },
          ]}
        />
      </div>

      {/* Data grid */}
      <div className={TABLE_CONTAINER}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] border-collapse text-left">
            <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-900">
              <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="w-10 px-4 py-3.5">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleAll}
                    aria-label="Select all leads"
                    className="h-3.5 w-3.5 rounded border-slate-300 bg-white text-purple-600 focus:ring-purple-500/40 dark:border-slate-600 dark:bg-slate-950"
                  />
                </th>
                <th className="px-4 py-3.5 font-semibold">Lead Info</th>
                <th className="px-4 py-3.5 font-semibold">Source</th>
                <th className="px-4 py-3.5 font-semibold">Status</th>
                <th className="px-4 py-3.5 font-semibold">AI Score</th>
                <th className="px-4 py-3.5 font-semibold">Deal Health</th>
                <th className="px-4 py-3.5 font-semibold">Last Active</th>
                <th className="w-12 px-4 py-3.5 font-semibold">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <LeadRow
                  key={row.id}
                  row={row}
                  selected={selected.has(row.id)}
                  menuOpen={menuOpenId === row.id}
                  autoContacted={isAutoContacted(row.id)}
                  autoContactRecord={getAutoContactRecord(row.id)}
                  onToggleSelect={() => toggleRow(row.id)}
                  onToggleMenu={() =>
                    setMenuOpenId((id) => (id === row.id ? null : row.id))
                  }
                  onCloseMenu={() => setMenuOpenId(null)}
                  onOpenDrawer={() => openFromGridRow(row)}
                  onOpenIceBreaker={() => openFromGridRow(row, { iceBreaker: true })}
                />
              ))}
            </tbody>
          </table>
        </div>

        {filtered.length === 0 && (
          <p className="px-4 py-12 text-center text-sm text-slate-500">
            No leads match your filters.
          </p>
        )}
      </div>

      {selected.size > 0 && (
        <p className="text-xs text-slate-500">
          {selected.size} lead{selected.size === 1 ? "" : "s"} selected
        </p>
      )}
    </div>
  );
}

function AutoContactedBadge({ record }: { record: AutoContactRecord }) {
  return (
    <span className="group/auto relative inline-flex">
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-gradient-to-r from-emerald-500/15 to-purple-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300 shadow-[0_0_14px_rgba(52,211,153,0.2)]">
        ⚡ Auto-Contacted
      </span>

      <span
        role="tooltip"
        className={`pointer-events-none absolute bottom-full left-0 z-30 mb-2 w-72 opacity-0 transition-opacity duration-200 group-hover/auto:opacity-100 ${TOOLTIP_PANEL}`}
      >
        <span className="block font-semibold text-emerald-400">AI dispatched · {formatDispatchedAt(record.dispatchedAt)}</span>
        <span className="mt-1 block text-slate-500">
          {record.daysInactive} days inactive · {record.deliveryStatus}
        </span>
        <span className="mt-2 block border-t border-slate-200 pt-2 italic text-slate-500 dark:border-slate-800 dark:text-slate-400">
          &ldquo;{record.message}&rdquo;
        </span>
      </span>
    </span>
  );
}

function GhostLeadAlert({
  daysInactive,
  onGenerateIceBreaker,
}: {
  daysInactive: number;
  onGenerateIceBreaker: () => void;
}) {
  return (
    <span className="group/ghost relative inline-flex shrink-0">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onGenerateIceBreaker();
        }}
        aria-label={`AI alert: no interaction in ${daysInactive} days. Click to generate ice-breaker.`}
        className="relative rounded-full p-0.5 text-red-400 transition hover:text-red-300"
      >
        <AlertCircle className="h-3.5 w-3.5" aria-hidden />
        <span className="absolute -right-0.5 -top-0.5 flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-60" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
        </span>
      </button>

      <span
        role="tooltip"
        className={`pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 w-56 -translate-x-1/2 opacity-0 transition-opacity duration-200 group-hover/ghost:opacity-100 ${TOOLTIP_PANEL}`}
      >
        AI Alert: No interaction in {daysInactive} days. Click to generate ice-breaker.
      </span>
    </span>
  );
}

function LeadRow({
  row,
  selected,
  menuOpen,
  autoContacted,
  autoContactRecord,
  onToggleSelect,
  onToggleMenu,
  onCloseMenu,
  onOpenDrawer,
  onOpenIceBreaker,
}: {
  row: LeadGridRow;
  selected: boolean;
  menuOpen: boolean;
  autoContacted: boolean;
  autoContactRecord?: AutoContactRecord;
  onToggleSelect: () => void;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  onOpenDrawer: () => void;
  onOpenIceBreaker: () => void;
}) {
  const statusStyle = STATUS_STYLES[row.status];
  const ghostLead = isGhostLead(row);
  const pendingGhost = ghostLead && !autoContacted;

  return (
    <tr
      className={`group cursor-pointer border-b border-slate-200/80 transition-colors duration-1000 last:border-b-0 dark:border-slate-800/80 ${
        autoContacted
          ? "bg-emerald-50 hover:bg-emerald-100/80 dark:bg-emerald-950/10 dark:hover:bg-emerald-950/20"
          : pendingGhost
            ? "animate-pulse bg-red-50 hover:bg-red-100/80 dark:bg-red-950/10 dark:hover:bg-red-950/20"
            : "hover:bg-slate-50 dark:hover:bg-slate-800/40"
      }`}
      onClick={onOpenDrawer}
    >
      <td className="px-4 py-3">
        <input
          type="checkbox"
          checked={selected}
          onChange={onToggleSelect}
          aria-label={`Select ${row.name}`}
          className="h-3.5 w-3.5 rounded border-slate-600 bg-slate-950 text-purple-600 focus:ring-purple-500/40"
          onClick={(e) => e.stopPropagation()}
        />
      </td>
      <td className="px-4 py-3">
        <div className="flex min-w-[12rem] items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-slate-200 to-slate-300 text-xs font-bold text-slate-700 ring-1 ring-slate-200 dark:from-slate-700 dark:to-slate-800 dark:text-slate-200 dark:ring-slate-700">
            {initials(row.name)}
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-1.5">
              <span className="truncate text-sm font-semibold text-slate-900 group-hover:text-purple-700 dark:text-white dark:group-hover:text-purple-200">
                {row.name}
              </span>
              {pendingGhost && (
                <GhostLeadAlert
                  daysInactive={row.daysInactive}
                  onGenerateIceBreaker={onOpenIceBreaker}
                />
              )}
            </span>
            <span className="block truncate text-xs text-slate-500">{row.email}</span>
          </span>
        </div>
      </td>
      <td className="px-4 py-3">
        <span className="inline-flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-300">
          <SourceIcon source={row.source} />
          {row.source}
        </span>
      </td>
      <td className="px-4 py-3">
        {autoContacted && autoContactRecord ? (
          <AutoContactedBadge record={autoContactRecord} />
        ) : (
          <span
            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${statusStyle.badge}`}
          >
            {row.status}
          </span>
        )}
      </td>
      <td className="px-4 py-3">
        <AiScoreCell score={row.aiScore} />
      </td>
      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
        <DealHealthBadge
          score={row.dealHealthScore}
          insight={row.dealHealthInsight}
        />
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-400">{row.lastActive}</td>
      <td className="relative px-4 py-3">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleMenu();
          }}
          aria-label={`Actions for ${row.name}`}
          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <MoreVertical className="h-4 w-4" />
        </button>
        {menuOpen && (
          <>
            <button
              type="button"
              className="fixed inset-0 z-10 cursor-default"
              aria-label="Close menu"
              onClick={onCloseMenu}
            />
            <div className="absolute right-4 top-full z-20 mt-1 min-w-[9rem] rounded-lg border border-slate-200 bg-white py-1 shadow-xl dark:border-slate-800 dark:bg-slate-900">
              {pendingGhost && (
                <button
                  type="button"
                  className="block w-full px-3 py-2 text-left text-xs text-red-300 hover:bg-red-950/30 hover:text-red-200"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseMenu();
                    onOpenIceBreaker();
                  }}
                >
                  Generate ice-breaker
                </button>
              )}
              <button
                type="button"
                className="block w-full px-3 py-2 text-left text-xs text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseMenu();
                  onOpenDrawer();
                }}
              >
                Open WhatsApp CRM
              </button>
              <Link
                href={`/dashboard/leads/${row.id}`}
                className="block px-3 py-2 text-xs text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseMenu();
                }}
              >
                View full profile
              </Link>
            </div>
          </>
        )}
      </td>
    </tr>
  );
}
