import type { ReactNode } from "react";
import Link from "next/link";
import type { NavIconKey } from "@/components/icons/nav-icons";
import { NavIcon } from "@/components/icons/nav-icons";

export function PageHeader({
  title,
  description,
  badge,
  icon,
  backHref,
  backLabel = "Pipeline",
  actions,
}: {
  title?: string;
  description?: string;
  badge?: string;
  icon?: NavIconKey;
  backHref?: string;
  backLabel?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0 flex-1">
        {backHref && (
          <Link
            href={backHref}
            className="mb-3 inline-flex items-center gap-1.5 text-sm text-[var(--text-medium)] transition hover:text-[var(--text-high)]"
          >
            <span aria-hidden>&larr;</span>
            {backLabel}
          </Link>
        )}
        {(title || icon) && (
          <div className="flex flex-wrap items-center gap-3">
            {icon && (
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-primary)]/15 text-[var(--color-primary)]">
                <NavIcon name={icon} />
              </span>
            )}
            <div>
              {title && (
                <h2 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white lg:text-2xl">
                  {title}
                </h2>
              )}
              {badge && (
                <span className="mt-1 inline-flex rounded-full border border-[var(--border)] bg-[var(--background)] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-medium)]">
                  {badge}
                </span>
              )}
            </div>
          </div>
        )}
        {description && (
          <p className={`max-w-2xl text-sm text-[var(--text-medium)] ${title || icon ? "mt-2" : ""}`}>
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
