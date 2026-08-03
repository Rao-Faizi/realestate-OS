"use client";

import { useState } from "react";

export function ControlPlaneSecretModal({
  open,
  title,
  description,
  confirmLabel,
  busy,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  busy?: boolean;
  onClose: () => void;
  onConfirm: (secret: string) => void | Promise<void>;
}) {
  const [secret, setSecret] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!secret.trim()) {
      setError("Control Plane secret is required.");
      return;
    }
    setError(null);
    try {
      await onConfirm(secret.trim());
      setSecret("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    }
  }

  function handleClose() {
    setSecret("");
    setError(null);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="control-plane-modal-title"
      onClick={handleClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl"
      >
        <div className="border-b border-[var(--border)] bg-[var(--background)] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-primary)]/15">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden className="text-[var(--color-primary)]">
                <path
                  d="M7 11V8a5 5 0 0 1 10 0v3M6 11h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1Z"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <div>
              <h2 id="control-plane-modal-title" className="text-lg font-semibold text-[var(--text-high)]">
                {title}
              </h2>
              <p className="text-xs text-[var(--text-medium)]">Secure authorization required</p>
            </div>
          </div>
        </div>

        <div className="px-6 py-5">
          <p className="text-sm text-[var(--text-medium)]">{description}</p>
          <label className="mt-4 flex flex-col gap-2 text-sm font-medium text-[var(--text-high)]">
            Control Plane secret
            <input
              type="password"
              autoComplete="off"
              required
              autoFocus
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              className="min-h-11 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 font-mono text-sm"
              placeholder="Enter secret…"
            />
          </label>
          <p className="mt-2 text-xs text-[var(--text-disabled)]">
            Verified server-side only — never stored in the browser.
          </p>
          {error && (
            <p role="alert" className="mt-3 rounded-lg bg-[var(--error-bg)] px-3 py-2 text-sm text-[var(--error-text)]">
              {error}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-2 border-t border-[var(--border)] bg-[var(--background)] px-6 py-4">
          <button
            type="submit"
            disabled={busy}
            className="min-h-11 flex-1 rounded-lg bg-[var(--color-primary)] px-4 text-sm font-semibold text-white disabled:opacity-50 sm:flex-none"
          >
            {busy ? "Working…" : confirmLabel}
          </button>
          <button
            type="button"
            onClick={handleClose}
            disabled={busy}
            className="min-h-11 rounded-lg border border-[var(--border)] px-4 text-sm font-medium text-[var(--text-high)]"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
