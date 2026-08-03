"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Info, X } from "lucide-react";
import { PremiumSelect } from "@/components/ui/premium-select";
import { PropertyImageUpload } from "@/components/properties/property-image-upload";
import { PROPERTY_TYPES, type Property, type PropertyType } from "@/lib/properties";

export interface PropertyFormValues {
  title: string;
  location: string;
  type: PropertyType;
  price: string;
  size: string;
  minimum_acceptable_price: string;
}

export interface PropertyFormImageState {
  file: File | null;
  removed: boolean;
}

export const EMPTY_PROPERTY_FORM: PropertyFormValues = {
  title: "",
  location: "",
  type: "Apartment",
  price: "",
  size: "",
  minimum_acceptable_price: "",
};

export function propertyToFormValues(property: Property): PropertyFormValues {
  return {
    title: property.title,
    location: property.location,
    type: property.type,
    price: String(property.price),
    size: property.size ?? "",
    minimum_acceptable_price: "",
  };
}

interface PropertyFormDrawerProps {
  open: boolean;
  mode: "create" | "edit";
  property: Property | null;
  currency?: string;
  saving: boolean;
  feedback: { ok: boolean; text: string } | null;
  onClose: () => void;
  onSubmit: (values: PropertyFormValues, image: PropertyFormImageState) => void;
}

export function PropertyFormDrawer({
  open,
  mode,
  property,
  currency,
  saving,
  feedback,
  onClose,
  onSubmit,
}: PropertyFormDrawerProps) {
  const [form, setForm] = useState<PropertyFormValues>(EMPTY_PROPERTY_FORM);
  const [showMinTooltip, setShowMinTooltip] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageRemoved, setImageRemoved] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(
      mode === "edit" && property ? propertyToFormValues(property) : EMPTY_PROPERTY_FORM
    );
    setShowMinTooltip(false);
    setImageFile(null);
    setImagePreview(null);
    setImageRemoved(false);
  }, [open, mode, property]);

  useEffect(() => {
    return () => {
      if (imagePreview?.startsWith("blob:")) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  function handleSelectFile(file: File) {
    if (imagePreview?.startsWith("blob:")) {
      URL.revokeObjectURL(imagePreview);
    }
    setImageFile(file);
    setImageRemoved(false);
    setImagePreview(URL.createObjectURL(file));
  }

  function handleRemoveImage() {
    if (imagePreview?.startsWith("blob:")) {
      URL.revokeObjectURL(imagePreview);
    }
    setImageFile(null);
    setImagePreview(null);
    setImageRemoved(true);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    onSubmit(form, { file: imageFile, removed: imageRemoved });
  }

  const displayImageUrl = imageRemoved
    ? null
    : imagePreview ?? (mode === "edit" ? property?.imageUrl ?? null : null);

  const inputClass =
    "h-11 w-full rounded-lg border border-slate-800 bg-slate-900 px-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/25 disabled:opacity-50";

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="presentation">
      <button
        type="button"
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        aria-label="Close property form"
        onClick={onClose}
      />
      <aside
        className="relative flex h-full w-full max-w-md animate-[slideIn_0.25s_ease-out] flex-col border-l border-slate-800 bg-slate-950 shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="property-form-title"
      >
        <div className="flex items-start justify-between border-b border-slate-800 px-5 py-4">
          <div>
            <h2 id="property-form-title" className="text-lg font-semibold text-white">
              {mode === "create" ? "Add New Property" : "Edit Property"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {mode === "create"
                ? "Listings are embedded for AI matching."
                : "Updates refresh the AI embedding."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
            <PropertyImageUpload
              previewUrl={displayImageUrl}
              disabled={saving}
              onSelectFile={handleSelectFile}
              onRemove={handleRemoveImage}
            />

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-400">Title</span>
              <input
                type="text"
                required
                maxLength={200}
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="Sunny 3BR with garden"
                className={inputClass}
                disabled={saving}
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-400">Location</span>
              <input
                type="text"
                required
                maxLength={200}
                value={form.location}
                onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
                placeholder="DHA Phase 6, Karachi"
                className={inputClass}
                disabled={saving}
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-400">Type</span>
                <PremiumSelect
                  ariaLabel="Property type"
                  value={form.type}
                  disabled={saving}
                  onChange={(next) =>
                    setForm((p) => ({ ...p, type: next as PropertyType }))
                  }
                  options={PROPERTY_TYPES.map((type) => ({ value: type, label: type }))}
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-400">Size</span>
                <input
                  type="text"
                  maxLength={100}
                  value={form.size}
                  onChange={(e) => setForm((p) => ({ ...p, size: e.target.value }))}
                  placeholder="2,400 sq ft"
                  className={inputClass}
                  disabled={saving}
                />
              </label>
            </div>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-400">
                Price ({currency || "USD"})
              </span>
              <input
                type="number"
                required
                min={1}
                value={form.price}
                onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))}
                placeholder="12000000"
                className={inputClass}
                disabled={saving}
              />
            </label>

            <label className="block">
              <span className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-400">
                Minimum price (hidden)
                <button
                  type="button"
                  aria-label="About minimum price"
                  onClick={() => setShowMinTooltip((v) => !v)}
                  className="rounded-full text-indigo-400 hover:text-indigo-300"
                >
                  <Info className="h-3.5 w-3.5" />
                </button>
              </span>
              <input
                type="number"
                min={1}
                value={form.minimum_acceptable_price}
                onChange={(e) =>
                  setForm((p) => ({ ...p, minimum_acceptable_price: e.target.value }))
                }
                placeholder={mode === "edit" ? "Leave blank to keep current" : "Optional"}
                className={`${inputClass} border-indigo-500/30 bg-indigo-950/20 focus:border-indigo-400/50`}
                disabled={saving}
              />
              {showMinTooltip && (
                <p className="mt-2 rounded-lg border border-indigo-500/20 bg-indigo-950/30 px-3 py-2 text-xs leading-relaxed text-indigo-200/90">
                  Sets the AI&apos;s negotiation floor. Never shown to clients or in this
                  dashboard — only used internally during offer evaluation.
                </p>
              )}
            </label>

            {feedback && (
              <p
                role="status"
                className={`rounded-lg px-3 py-2 text-xs ${
                  feedback.ok
                    ? "border border-emerald-800/50 bg-emerald-950/40 text-emerald-300"
                    : "border border-red-900/50 bg-red-950/40 text-red-300"
                }`}
              >
                {feedback.text}
              </p>
            )}
          </div>

          <div className="border-t border-slate-800 p-5">
            <button
              type="submit"
              disabled={saving}
              className="h-11 w-full rounded-lg bg-[var(--color-primary)] text-sm font-semibold text-white shadow-lg transition hover:scale-[1.02] hover:brightness-110 active:scale-[0.98] disabled:scale-100 disabled:opacity-50"
            >
              {saving
                ? "Saving…"
                : mode === "create"
                  ? "Add Property"
                  : "Save Changes"}
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}
