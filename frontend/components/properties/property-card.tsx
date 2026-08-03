"use client";

import Link from "next/link";
import { Home, Pencil, Sparkles, Tag, Trash2 } from "lucide-react";
import { formatBudget } from "@/lib/tenant-context";
import type { Property } from "@/lib/properties";

interface PropertyCardProps {
  property: Property;
  currency?: string;
  isAdmin: boolean;
  busy: boolean;
  matchScore?: number;
  onEdit: (property: Property) => void;
  onToggleStatus: (property: Property) => void;
  onDelete: (property: Property) => void;
}

export function PropertyCard({
  property,
  currency,
  isAdmin,
  busy,
  matchScore,
  onEdit,
  onToggleStatus,
  onDelete,
}: PropertyCardProps) {
  const priceLabel = formatBudget(property.price, currency) ?? property.price.toLocaleString();
  const isSold = property.status === "Sold";
  const hasImage = Boolean(property.imageUrl);

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:border-slate-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-950/40 dark:hover:border-slate-700 dark:hover:shadow-[0_8px_30px_rgba(0,0,0,0.25)]">
      <Link
        href={`/dashboard/properties/${property.property_id}`}
        className="block flex-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/50"
      >
        <div className="relative aspect-[16/10] overflow-hidden bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950">
        {hasImage ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={property.imageUrl!}
              alt={property.title}
              className="absolute inset-0 h-full w-full object-cover"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/10 to-transparent" />
          </>
        ) : (
          <>
            <div className="absolute inset-0 flex items-center justify-center">
              <Home className="h-10 w-10 text-slate-600/80" strokeWidth={1.25} aria-hidden />
            </div>
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />
          </>
        )}

        <div className="absolute left-3 top-3 z-10 flex flex-wrap items-center gap-1.5">
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
              isSold
                ? "bg-red-950/90 text-red-300 ring-1 ring-red-500/30"
                : "bg-emerald-950/90 text-emerald-300 ring-1 ring-emerald-500/30"
            }`}
          >
            {property.status}
          </span>
          {matchScore != null && (
            <span className="rounded-full border border-purple-500/40 bg-purple-600/25 px-2.5 py-0.5 text-[10px] font-bold tabular-nums text-purple-200 shadow-[0_0_14px_rgba(168,85,247,0.45)]">
              {matchScore}% Match
            </span>
          )}
        </div>

        <span className="absolute right-3 top-3 z-10 inline-flex items-center gap-1 rounded-full bg-indigo-600/90 px-2 py-0.5 text-[10px] font-semibold text-white shadow-[0_0_12px_rgba(79,70,229,0.4)]">
          <Sparkles className="h-3 w-3" aria-hidden />
          AI Embedded
        </span>
      </div>

        <div className="flex flex-1 flex-col p-4">
          <h3 className="truncate text-base font-bold text-slate-900 transition group-hover:text-purple-700 dark:text-white dark:group-hover:text-purple-200">
            {property.title}
          </h3>
          <p className="mt-1 truncate text-sm text-slate-400">{property.location}</p>
          <p className="mt-0.5 text-xs font-medium uppercase tracking-wide text-slate-500">
            {property.type}
            {property.size ? ` · ${property.size}` : ""}
          </p>

          <div className="mt-auto flex items-end justify-between gap-3 pt-4">
            <p className="font-mono text-xl font-bold tabular-nums tracking-tight text-slate-900 dark:text-white">
              {priceLabel}
            </p>
          </div>
        </div>
      </Link>

      {isAdmin && (
        <div className="flex items-center gap-1 border-t border-slate-200/80 p-4 pt-3 dark:border-slate-800/80">
          <button
            type="button"
            disabled={busy}
            onClick={() => onEdit(property)}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium text-slate-400 transition hover:bg-slate-800/60 hover:text-slate-200 disabled:opacity-40"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden />
            Edit
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onToggleStatus(property)}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium text-slate-400 transition hover:bg-slate-800/60 hover:text-slate-200 disabled:opacity-40"
          >
            <Tag className="h-3.5 w-3.5" aria-hidden />
            {isSold ? "Relist" : "Mark Sold"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onDelete(property)}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium text-slate-500 transition hover:bg-red-950/40 hover:text-red-300 disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden />
            Delete
          </button>
        </div>
      )}
    </article>
  );
}
