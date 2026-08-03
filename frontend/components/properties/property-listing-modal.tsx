"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Loader2, X } from "lucide-react";
import { PremiumSelect } from "@/components/ui/premium-select";
import {
  PROPERTY_TYPES,
  publishPropertyListing,
  type PropertyListingFormInput,
  type PropertyType,
} from "@/lib/properties";

export interface PropertyListingFormState {
  title: string;
  priceLabel: string;
  location: string;
  description: string;
  bedrooms: string;
  bathrooms: string;
  areaSize: string;
  parking: string;
  coverImageUrl: string;
  galleryUrls: string;
  type: PropertyType;
}

export const EMPTY_LISTING_FORM: PropertyListingFormState = {
  title: "",
  priceLabel: "",
  location: "",
  description: "",
  bedrooms: "",
  bathrooms: "",
  areaSize: "",
  parking: "",
  coverImageUrl: "",
  galleryUrls: "",
  type: "Villa",
};

const inputClass =
  "w-full rounded-lg border border-slate-700/80 bg-slate-950/50 px-3 py-2.5 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/30";

interface PropertyListingModalProps {
  open: boolean;
  tenantId: string;
  onClose: () => void;
  onPublished?: () => void;
}

function toFormInput(form: PropertyListingFormState): PropertyListingFormInput {
  return {
    title: form.title,
    priceLabel: form.priceLabel,
    location: form.location,
    description: form.description,
    bedrooms: Number(form.bedrooms) || 0,
    bathrooms: Number(form.bathrooms) || 0,
    areaSize: Number(form.areaSize) || 0,
    parking: Number(form.parking) || 0,
    coverImageUrl: form.coverImageUrl,
    galleryUrls: form.galleryUrls
      .split(/[\n,]+/)
      .map((url) => url.trim())
      .filter(Boolean),
    type: form.type,
  };
}

export function PropertyListingModal({
  open,
  tenantId,
  onClose,
  onPublished,
}: PropertyListingModalProps) {
  const [form, setForm] = useState<PropertyListingFormState>(EMPTY_LISTING_FORM);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(EMPTY_LISTING_FORM);
      setError(null);
      requestAnimationFrame(() => setVisible(true));
    } else {
      setVisible(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !publishing) onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, publishing, onClose]);

  if (!open) return null;

  function updateField<K extends keyof PropertyListingFormState>(
    key: K,
    value: PropertyListingFormState[K]
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (publishing) return;

    if (!form.title.trim() || !form.priceLabel.trim() || !form.location.trim()) {
      setError("Title, price, and location are required.");
      return;
    }

    setPublishing(true);
    setError(null);

    try {
      await publishPropertyListing(tenantId, toFormInput(form));
      setForm(EMPTY_LISTING_FORM);
      onPublished?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not publish the listing.");
    } finally {
      setPublishing(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" aria-hidden={!open}>
      <button
        type="button"
        aria-label="Close listing form"
        onClick={() => !publishing && onClose()}
        className={`absolute inset-0 bg-black/70 backdrop-blur-sm transition-opacity duration-300 ${
          visible ? "opacity-100" : "opacity-0"
        }`}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="property-listing-title"
        className={`relative z-10 flex max-h-[min(92vh,880px)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-slate-950/75 shadow-[0_24px_80px_rgba(0,0,0,0.55)] backdrop-blur-xl transition-all duration-300 ${
          visible ? "scale-100 opacity-100" : "scale-95 opacity-0"
        }`}
      >
        <div className="flex items-start justify-between border-b border-slate-800/80 px-6 py-5">
          <div>
            <h2 id="property-listing-title" className="text-lg font-semibold text-white">
              Create New Property Listing
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Publish directly to Firestore — your catalog updates in real time.
            </p>
          </div>
          <button
            type="button"
            onClick={() => !publishing && onClose()}
            aria-label="Close"
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex min-h-0 flex-1 flex-col">
          <div className="space-y-5 overflow-y-auto px-6 py-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="mb-1.5 block text-xs font-medium text-slate-400">Title</span>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => updateField("title", e.target.value)}
                  placeholder="The Obsidian Penthouse"
                  className={inputClass}
                  required
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-400">Price</span>
                <input
                  type="text"
                  value={form.priceLabel}
                  onChange={(e) => updateField("priceLabel", e.target.value)}
                  placeholder="PKR 15 Crore"
                  className={inputClass}
                  required
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-400">Property Type</span>
                <PremiumSelect
                  ariaLabel="Property type"
                  value={form.type}
                  onChange={(next) => updateField("type", next as PropertyType)}
                  options={PROPERTY_TYPES.map((type) => ({ value: type, label: type }))}
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="mb-1.5 block text-xs font-medium text-slate-400">Location</span>
                <input
                  type="text"
                  value={form.location}
                  onChange={(e) => updateField("location", e.target.value)}
                  placeholder="DHA Phase 6, Lahore"
                  className={inputClass}
                  required
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="mb-1.5 block text-xs font-medium text-slate-400">Description</span>
                <textarea
                  value={form.description}
                  onChange={(e) => updateField("description", e.target.value)}
                  rows={4}
                  placeholder="Architectural overview, amenities, and buyer highlights…"
                  className={`${inputClass} resize-y min-h-[6rem]`}
                />
              </label>
            </div>

            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-purple-400/90">
                Specs Matrix
              </p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {(
                  [
                    ["bedrooms", "Bedrooms"],
                    ["bathrooms", "Bathrooms"],
                    ["areaSize", "Area Size"],
                    ["parking", "Parking"],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="block">
                    <span className="mb-1.5 block text-[11px] font-medium text-slate-500">
                      {label}
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={form[key]}
                      onChange={(e) => updateField(key, e.target.value)}
                      className={inputClass}
                    />
                  </label>
                ))}
              </div>
            </div>

            <div className="grid gap-4">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-400">
                  Cover Image URL
                </span>
                <input
                  type="url"
                  value={form.coverImageUrl}
                  onChange={(e) => updateField("coverImageUrl", e.target.value)}
                  placeholder="https://images.unsplash.com/photo-…"
                  className={inputClass}
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-400">
                  Additional Image URLs
                </span>
                <textarea
                  value={form.galleryUrls}
                  onChange={(e) => updateField("galleryUrls", e.target.value)}
                  rows={3}
                  placeholder="One URL per line or comma-separated"
                  className={`${inputClass} resize-y min-h-[5rem] font-mono text-xs`}
                />
              </label>
            </div>

            {error && (
              <p role="alert" className="rounded-lg border border-red-500/30 bg-red-950/40 px-3 py-2 text-sm text-red-300">
                {error}
              </p>
            )}
          </div>

          <div className="border-t border-slate-800/80 px-6 py-4">
            <button
              type="submit"
              disabled={publishing}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-[0_0_24px_rgba(124,58,237,0.35)] transition hover:from-purple-500 hover:to-indigo-500 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {publishing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  Publishing to Cloud…
                </>
              ) : (
                "Publish Listing"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
