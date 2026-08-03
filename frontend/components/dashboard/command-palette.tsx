"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  MessageSquare,
  Plus,
  Search,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useCommandPalette } from "@/lib/command-palette-context";
import { toggleTheme } from "@/lib/theme";

interface CommandAction {
  id: string;
  label: string;
  icon: LucideIcon;
  shortcut: string;
  category: "properties" | "leads" | "system";
  keywords: string[];
  run: () => void;
}

const CATEGORY_META = {
  properties: { emoji: "🏠", title: "Properties", subtitle: "Quick Actions" },
  leads: { emoji: "👥", title: "Leads & CRM", subtitle: "" },
  system: { emoji: "⚙️", title: "System Settings", subtitle: "" },
} as const;

function modKeyLabel(): string {
  if (typeof navigator === "undefined") return "⌘";
  return /Mac|iPhone|iPad/i.test(navigator.userAgent) ? "⌘" : "Ctrl";
}

export function CommandPalette() {
  const { open, setOpen } = useCommandPalette();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const mod = modKeyLabel();

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setActiveIndex(0);
  }, [setOpen]);

  const navigate = useCallback(
    (href: string) => {
      close();
      router.push(href);
    },
    [close, router]
  );

  const actions: CommandAction[] = useMemo(
    () => [
      {
        id: "search-properties",
        label: "Search Property Catalog…",
        icon: Search,
        shortcut: `${mod} P`,
        category: "properties",
        keywords: ["property", "catalog", "listings", "search", "inventory"],
        run: () => navigate("/dashboard/properties?focus=search"),
      },
      {
        id: "add-property",
        label: "Add New Property Listing",
        icon: Plus,
        shortcut: `${mod} N`,
        category: "properties",
        keywords: ["add", "new", "listing", "create", "property"],
        run: () => navigate("/dashboard/properties?new=1"),
      },
      {
        id: "leads-grid",
        label: "Open Lead Intelligence Grid",
        icon: Users,
        shortcut: `${mod} L`,
        category: "leads",
        keywords: ["leads", "intelligence", "grid", "hot", "crm"],
        run: () => navigate("/dashboard/leads"),
      },
      {
        id: "pipeline",
        label: "Open Sales Pipeline",
        icon: Users,
        shortcut: `${mod} Shift L`,
        category: "leads",
        keywords: ["pipeline", "kanban", "stages", "drag", "sales"],
        run: () => navigate("/dashboard/pipeline"),
      },
      {
        id: "whatsapp",
        label: "Open WhatsApp Automation Chat",
        icon: MessageSquare,
        shortcut: `${mod} W`,
        category: "leads",
        keywords: ["whatsapp", "chat", "message", "automation", "inbox"],
        run: () => navigate("/dashboard/pipeline"),
      },
      {
        id: "smart-match",
        label: "Run AI Property Match",
        icon: Sparkles,
        shortcut: `${mod} M`,
        category: "properties",
        keywords: ["ai", "match", "smart", "buyer", "listing", "pair", "score", "intent", "rag"],
        run: () => navigate("/dashboard/properties?focus=ai"),
      },
      {
        id: "scheduling",
        label: "Open Smart Scheduling Timeline",
        icon: CalendarDays,
        shortcut: `${mod} Shift S`,
        category: "leads",
        keywords: ["calendar", "scheduling", "meetings", "tours", "appointments", "timeline"],
        run: () => navigate("/dashboard/calendar"),
      },
      {
        id: "theme",
        label: "Toggle Dark/Neon Accent Theme",
        icon: Sparkles,
        shortcut: `${mod} T`,
        category: "system",
        keywords: ["theme", "dark", "light", "neon", "accent", "mode", "appearance"],
        run: () => {
          toggleTheme();
          close();
        },
      },
    ],
    [close, mod, navigate]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (action) =>
        action.label.toLowerCase().includes(q) ||
        action.keywords.some((k) => k.includes(q))
    );
  }, [actions, query]);

  const grouped = useMemo(() => {
    const order: CommandAction["category"][] = ["properties", "leads", "system"];
    return order
      .map((category) => ({
        category,
        items: filtered.filter((a) => a.category === category),
      }))
      .filter((g) => g.items.length > 0);
  }, [filtered]);

  const flatItems = useMemo(() => grouped.flatMap((g) => g.items), [grouped]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => window.clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }

      if (flatItems.length === 0) return;

      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((i) => (i + 1) % flatItems.length);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex((i) => (i - 1 + flatItems.length) % flatItems.length);
      } else if (event.key === "Enter") {
        event.preventDefault();
        flatItems[activeIndex]?.run();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, close, flatItems, activeIndex]);

  useEffect(() => {
    if (!listRef.current || !open) return;
    const active = listRef.current.querySelector("[data-active='true']");
    active?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

  useEffect(() => {
    function onGlobalKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (open) close();
        else setOpen(true);
      }
    }
    window.addEventListener("keydown", onGlobalKeyDown);
    return () => window.removeEventListener("keydown", onGlobalKeyDown);
  }, [open, setOpen, close]);

  if (!open) return null;

  let runningIndex = 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 pt-[12vh] backdrop-blur-md sm:pt-[15vh]"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        className="mx-4 w-full max-w-2xl overflow-hidden rounded-xl border border-purple-500/30 bg-slate-900/80 shadow-[0_0_50px_rgba(139,92,246,0.15)]"
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
      >
        <div className="relative border-b border-white/10">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-purple-400/80"
            aria-hidden
          />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search commands, pages, and actions…"
            className="w-full bg-transparent py-4 pl-12 pr-20 text-lg text-white placeholder:text-slate-400 focus:outline-none focus:ring-0"
            autoComplete="off"
            spellCheck={false}
          />
          <kbd className="absolute right-4 top-1/2 hidden -translate-y-1/2 rounded border border-white/10 bg-slate-950/60 px-2 py-0.5 text-[10px] font-medium text-slate-400 sm:inline">
            ESC
          </kbd>
        </div>

        <div ref={listRef} className="max-h-[min(50vh,420px)] overflow-y-auto p-2">
          {flatItems.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-slate-500">No matching commands.</p>
          ) : (
            grouped.map(({ category, items }) => {
              const meta = CATEGORY_META[category];
              return (
                <div key={category} className="mb-2 last:mb-0">
                  <p className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    <span className="mr-1.5">{meta.emoji}</span>
                    {meta.title}
                    {meta.subtitle ? ` (${meta.subtitle})` : ""}
                  </p>
                  <ul className="space-y-0.5">
                    {items.map((item) => {
                      const index = runningIndex++;
                      const isActive = index === activeIndex;
                      const Icon = item.icon;
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            data-active={isActive}
                            onMouseEnter={() => setActiveIndex(index)}
                            onClick={() => item.run()}
                            className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-4 py-3 text-left text-slate-300 transition-all ${
                              isActive
                                ? "bg-purple-600/20 text-white"
                                : "hover:bg-purple-600/20 hover:text-white"
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-3">
                              <Icon className="h-4 w-4 shrink-0 text-purple-400/90" aria-hidden />
                              <span className="truncate text-sm font-medium">{item.label}</span>
                            </span>
                            <kbd className="ml-3 shrink-0 rounded border border-white/10 bg-slate-950/50 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                              {item.shortcut}
                            </kbd>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-4 py-2.5 text-[10px] text-slate-500">
          <span className="flex items-center gap-2">
            <kbd className="rounded border border-white/10 bg-slate-950/50 px-1.5 py-0.5">↑↓</kbd>
            navigate
            <kbd className="rounded border border-white/10 bg-slate-950/50 px-1.5 py-0.5">↵</kbd>
            select
          </span>
          <span>
            <kbd className="rounded border border-white/10 bg-slate-950/50 px-1.5 py-0.5">
              {mod}K
            </kbd>{" "}
            toggle
          </span>
        </div>
      </div>
    </div>
  );
}
