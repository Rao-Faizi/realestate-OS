"use client";

import { useId } from "react";

/** Brand-inspired service icons for the System Health dashboard (simplified SVGs). */

export type ServiceIconName = "meta_graph_api" | "llm_provider" | "firebase" | "default";

export function resolveServiceIconName(serviceName: string): ServiceIconName {
  if (serviceName === "meta_graph_api") return "meta_graph_api";
  if (serviceName === "llm_provider") return "llm_provider";
  if (serviceName === "firebase") return "firebase";
  return "default";
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path
        fill="#25D366"
        d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.435 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"
      />
    </svg>
  );
}

function GeminiIcon({ className }: { className?: string }) {
  const gradId = useId();
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#4285F4" />
          <stop offset="45%" stopColor="#9B72CB" />
          <stop offset="100%" stopColor="#D96570" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${gradId})`}
        d="M12 2.5 14.2 9 21 11.2 14.2 13.4 12 20 9.8 13.4 3 11.2 9.8 9 12 2.5Z"
      />
      <path
        fill={`url(#${gradId})`}
        opacity="0.75"
        d="M19.5 16.5 20.4 19 22.8 19.9 20.4 20.8 19.5 23.3 18.6 20.8 16.2 19.9 18.6 19 19.5 16.5Z"
      />
    </svg>
  );
}

function FirebaseIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path
        d="M6.4 19.2 3.9 11.4c-.12-.38.35-.7.68-.48l7.1 5.2-5.28 3.08Z"
        fill="#FFA000"
      />
      <path d="M6.4 19.2 12.5 5.1c.14-.43.74-.43.88 0l6.1 14.1H6.4Z" fill="#FFCA28" />
      <path
        d="M6.4 19.2h12.2l-2.9 2.9c-.32.32-.86.32-1.18 0L6.4 19.2Z"
        fill="#FFA000"
      />
    </svg>
  );
}

function DefaultServiceIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
    >
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}

export function ServiceHealthIcon({
  name,
  className = "h-6 w-6",
}: {
  name: ServiceIconName;
  className?: string;
}) {
  switch (name) {
    case "meta_graph_api":
      return <WhatsAppIcon className={className} />;
    case "llm_provider":
      return <GeminiIcon className={className} />;
    case "firebase":
      return <FirebaseIcon className={className} />;
    default:
      return <DefaultServiceIcon className={`${className} text-[var(--text-medium)]`} />;
  }
}

export function ServiceIconBadge({
  serviceName,
  uiLevel,
}: {
  serviceName: string;
  uiLevel: "green" | "yellow" | "red";
}) {
  const iconName = resolveServiceIconName(serviceName);
  const ringClass =
    uiLevel === "green"
      ? "ring-[var(--success-text)]/25"
      : uiLevel === "yellow"
        ? "ring-[var(--warning-text)]/35"
        : "ring-[var(--error-text)]/35";

  return (
    <div
      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--background)] shadow-sm ring-2 ${ringClass}`}
    >
      <ServiceHealthIcon name={iconName} className="h-7 w-7" />
    </div>
  );
}
