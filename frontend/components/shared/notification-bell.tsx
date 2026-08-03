"use client";

/**
 * In-app notification inbox for serious offers (FTLD 10.3.3).
 * Real-time Firestore subscription; complements optional SMTP email.
 */

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import {
  markNotificationRead,
  subscribeToNotifications,
  type AgentNotification,
} from "@/lib/notifications";

export function NotificationBell() {
  const { user, claims } = useAuth();
  const [items, setItems] = useState<AgentNotification[]>([]);
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user || !claims) return;
    return subscribeToNotifications(
      claims.tenantId,
      user.uid,
      setItems,
      () => {}
    );
  }, [user, claims]);

  useEffect(() => {
    if (!open) return;
    function onClickOutside(event: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [open]);

  const unread = items.filter((n) => !n.is_read).length;

  async function handleOpenItem(item: AgentNotification) {
    if (!item.is_read) {
      try {
        await markNotificationRead(item.notification_id);
      } catch {
        // Non-fatal — the item still navigates.
      }
    }
    setOpen(false);
  }

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
        className="relative flex min-h-11 min-w-11 items-center justify-center rounded-md border border-[var(--border)] text-[var(--text-high)] transition hover:border-[var(--text-medium)]"
      >
        <span aria-hidden className="text-base">
          &#128276;
        </span>
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--color-primary)] px-1 text-[10px] font-bold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-lg border border-[var(--border)] bg-[var(--surface)] shadow-lg">
          <p className="border-b border-[var(--border)] px-3 py-2 text-sm font-semibold text-[var(--text-high)]">
            Notifications
          </p>
          <ul className="max-h-80 overflow-y-auto">
            {items.length === 0 ? (
              <li className="px-3 py-4 text-sm text-[var(--text-disabled)]">
                No notifications yet.
              </li>
            ) : (
              items.map((item) => (
                <li key={item.notification_id}>
                  <Link
                    href={
                      item.type === "SYSTEM_HEALTH_ALERT"
                        ? "/dashboard/health"
                        : `/dashboard/leads/${item.lead_id}`
                    }
                    onClick={() => handleOpenItem(item)}
                    className={`block border-b border-[var(--border)] px-3 py-2.5 text-sm transition hover:bg-[var(--background)] ${
                      item.is_read ? "text-[var(--text-medium)]" : "text-[var(--text-high)]"
                    }`}
                  >
                    <p className="font-medium">{item.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-xs text-[var(--text-medium)]">
                      {item.body}
                    </p>
                  </Link>
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
