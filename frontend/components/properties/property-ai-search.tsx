"use client";

import { type FormEvent, type RefObject } from "react";
import { Sparkles } from "lucide-react";

const SUGGESTION_TAGS = [
  "High-budget DHA Villas",
  "TikTok Lead Requirements Match",
  "Bahria Penthouse for Investor",
  "Gulberg 3-Bed Under 2.5Cr",
] as const;

interface PropertyAiSearchProps {
  query: string;
  running: boolean;
  onQueryChange: (value: string) => void;
  onRunMatch: (query: string) => void;
  inputRef?: RefObject<HTMLInputElement | null>;
}

export function PropertyAiSearch({
  query,
  running,
  onQueryChange,
  onRunMatch,
  inputRef,
}: PropertyAiSearchProps) {
  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    onRunMatch(query);
  }

  return (
    <div className="w-full">
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-slate-100/80 p-4 shadow-sm backdrop-blur-md dark:border-slate-700 dark:bg-slate-800/50 dark:shadow-[0_0_30px_rgba(139,92,246,0.1)]"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Sparkles
              className="h-5 w-5 shrink-0 text-purple-600 shadow-none dark:text-purple-400 dark:shadow-[0_0_12px_rgba(167,139,250,0.5)]"
              aria-hidden
            />
            <input
              ref={inputRef}
              id="property-ai-search"
              type="text"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="e.g. Find luxury villas in DHA for a verified buyer under 12 crore..."
              className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none sm:text-base dark:text-white dark:placeholder:text-slate-400"
            />
          </div>

          <button
            type="submit"
            disabled={running || !query.trim()}
            className="shrink-0 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {running ? "Matching…" : "Run AI Match"}
          </button>
        </div>
      </form>

      <div className="mt-3 flex flex-wrap gap-2">
        {SUGGESTION_TAGS.map((tag) => (
          <button
            key={tag}
            type="button"
            onClick={() => onQueryChange(tag)}
            className="rounded-full border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-purple-500/30 dark:hover:bg-purple-500/10 dark:hover:text-purple-300"
          >
            {tag}
          </button>
        ))}
      </div>
    </div>
  );
}
