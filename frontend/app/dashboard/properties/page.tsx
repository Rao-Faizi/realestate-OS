"use client";

/**
 * AI-Powered Property Hub — unified catalog with RAG-style smart matching.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import { PremiumSelect } from "@/components/ui/premium-select";
import { INPUT_FIELD, PAGE_TITLE, PANEL_CARD } from "@/lib/tokens/ui-tokens";
import { PropertyAiSearch } from "@/components/properties/property-ai-search";
import { PropertyCard } from "@/components/properties/property-card";
import { PropertyListingModal } from "@/components/properties/property-listing-modal";
import {
  PropertyFormDrawer,
  type PropertyFormImageState,
  type PropertyFormValues,
} from "@/components/properties/property-form-drawer";
import { useAuth } from "@/lib/auth-context";
import { createProperty, deleteProperty, setPropertyStatus, updateProperty } from "@/lib/api";
import { uploadPropertyImage } from "@/lib/property-images";
import {
  computeCatalogMatchScores,
  sortPropertiesByMatchScore,
} from "@/lib/property-catalog-ai-match";
import {
  PROPERTY_TYPES,
  fetchPropertyCatalog,
  subscribeToProperties,
  type Property,
  type PropertyStatus,
  type PropertyType,
} from "@/lib/properties";
import { isUsingFallbackCatalog } from "@/lib/properties-fallback";
import { useTenant } from "@/lib/tenant-context";

type StatusFilter = "all" | PropertyStatus;
type TypeFilter = "all" | PropertyType;

function validateForm(values: PropertyFormValues): string | null {
  const price = Number(values.price);
  const minPrice = values.minimum_acceptable_price
    ? Number(values.minimum_acceptable_price)
    : null;

  if (!values.title.trim() || !values.location.trim() || !price || price <= 0) {
    return "Title, location, and a positive price are required.";
  }
  if (minPrice !== null && (minPrice <= 0 || minPrice > price)) {
    return "Minimum price must be positive and not exceed the listing price.";
  }
  return null;
}

export default function PropertiesPage() {
  const { claims } = useAuth();
  const tenant = useTenant();
  const isAdmin = claims?.role === "Admin";
  const searchParams = useSearchParams();
  const aiInputRef = useRef<HTMLInputElement>(null);
  const handledParams = useRef(false);

  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [aiQuery, setAiQuery] = useState("");
  const [aiMatchActive, setAiMatchActive] = useState(false);
  const [matchScores, setMatchScores] = useState<Record<string, number>>({});
  const [aiRunning, setAiRunning] = useState(false);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [listingModalOpen, setListingModalOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [editingProperty, setEditingProperty] = useState<Property | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [usingFallback, setUsingFallback] = useState(false);

  useEffect(() => {
    if (!claims) return;

    let cancelled = false;

    void fetchPropertyCatalog(claims.tenantId).then((next) => {
      if (cancelled) return;
      setProperties(next);
      setUsingFallback(isUsingFallbackCatalog(next, claims.tenantId));
      setLoading(false);
      setListError(null);
    });

    const unsubscribe = subscribeToProperties(
      claims.tenantId,
      (next) => {
        setProperties(next);
        setUsingFallback(isUsingFallbackCatalog(next, claims.tenantId));
        setLoading(false);
        setListError(null);
      },
      () => {
        setLoading(false);
        setListError("Unable to load listings right now. Please try again shortly.");
      }
    );

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [claims]);

  const runAiMatch = useCallback(
    (input: string) => {
      const trimmed = input.trim();
      if (!trimmed) return;

      setAiRunning(true);
      setAiQuery(trimmed);

      window.setTimeout(() => {
        const scores = computeCatalogMatchScores(properties, trimmed);
        setMatchScores(scores);
        setAiMatchActive(true);
        setAiRunning(false);
      }, 650);
    },
    [properties]
  );

  useEffect(() => {
    if (aiMatchActive && aiQuery.trim()) {
      setMatchScores(computeCatalogMatchScores(properties, aiQuery));
    }
  }, [properties, aiMatchActive, aiQuery]);

  const filtered = useMemo(() => {
    let rows = properties.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (typeFilter !== "all" && p.type !== typeFilter) return false;
      return true;
    });

    if (aiMatchActive) {
      rows = sortPropertiesByMatchScore(rows, matchScores);
    }

    return rows;
  }, [properties, statusFilter, typeFilter, aiMatchActive, matchScores]);

  function openListingModal() {
    setListingModalOpen(true);
  }

  function openEditDrawer(property: Property) {
    setDrawerMode("edit");
    setEditingProperty(property);
    setFeedback(null);
    setDrawerOpen(true);
  }

  function closeDrawer() {
    if (saving) return;
    setDrawerOpen(false);
    setEditingProperty(null);
    setFeedback(null);
  }

  useEffect(() => {
    if (handledParams.current) return;
    if (searchParams.get("new") === "1" && isAdmin) {
      openListingModal();
      handledParams.current = true;
    } else if (
      searchParams.get("focus") === "search" ||
      searchParams.get("focus") === "ai"
    ) {
      aiInputRef.current?.focus();
      handledParams.current = true;
    }
  }, [searchParams, isAdmin]);

  async function handleFormSubmit(values: PropertyFormValues, image: PropertyFormImageState) {
    const validationError = validateForm(values);
    if (validationError) {
      setFeedback({ ok: false, text: validationError });
      return;
    }

    if (!claims) return;

    const price = Number(values.price);
    const minPrice = values.minimum_acceptable_price
      ? Number(values.minimum_acceptable_price)
      : null;
    const size = values.size.trim() || null;

    setSaving(true);
    setFeedback(null);
    try {
      let imageUrl: string | null | undefined;

      if (image.file) {
        const folderId =
          drawerMode === "edit" && editingProperty
            ? editingProperty.property_id
            : crypto.randomUUID();
        imageUrl = await uploadPropertyImage(claims.tenantId, folderId, image.file);
      } else if (image.removed) {
        imageUrl = null;
      } else if (drawerMode === "edit" && editingProperty) {
        imageUrl = editingProperty.imageUrl ?? null;
      }

      if (drawerMode === "create") {
        await createProperty({
          title: values.title.trim(),
          price,
          location: values.location.trim(),
          type: values.type,
          size,
          imageUrl: imageUrl ?? null,
          minimum_acceptable_price: minPrice,
        });
        setFeedback({ ok: true, text: "Property added — AI can now recommend it." });
        setTimeout(() => {
          setDrawerOpen(false);
          setFeedback(null);
        }, 800);
      } else if (editingProperty) {
        const payload = {
          title: values.title.trim(),
          price,
          location: values.location.trim(),
          type: values.type,
          size,
          ...(minPrice !== null ? { minimum_acceptable_price: minPrice } : {}),
        };
        if (image.file || image.removed) {
          await updateProperty(editingProperty.property_id, {
            ...payload,
            imageUrl: imageUrl ?? null,
          });
        } else {
          await updateProperty(editingProperty.property_id, payload);
        }
        setFeedback({ ok: true, text: "Property updated." });
        setTimeout(() => {
          setDrawerOpen(false);
          setFeedback(null);
        }, 800);
      }
    } catch (error) {
      setFeedback({
        ok: false,
        text: error instanceof Error ? error.message : "Could not save the listing.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(property: Property) {
    const next = property.status === "Sold" ? "Available" : "Sold";
    setBusyId(property.property_id);
    try {
      await setPropertyStatus(property.property_id, next);
    } catch (error) {
      setListError(
        error instanceof Error ? error.message : "Could not update the listing status."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(property: Property) {
    if (
      !window.confirm(
        `Delete "${property.title}"? This cannot be undone and removes the listing from AI recommendations.`
      )
    ) {
      return;
    }
    setBusyId(property.property_id);
    try {
      await deleteProperty(property.property_id);
    } catch (error) {
      setListError(
        error instanceof Error ? error.message : "Could not delete the listing."
      );
    } finally {
      setBusyId(null);
    }
  }

  const filterTriggerClass = `${INPUT_FIELD} flex h-10 w-full min-w-[9rem] items-center justify-between gap-2 px-3 text-sm hover:border-slate-300 dark:hover:border-slate-700`;

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className={`${PAGE_TITLE} text-2xl sm:text-3xl`}>
            AI-Powered Property Hub
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Browse embedded listings and run natural-language RAG matching in one place.
          </p>
          {usingFallback && (
            <p className="mt-2 text-xs text-amber-400/90">
              Showing demo listings — Firestore catalog is empty. Add properties to replace these.
            </p>
          )}
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={openListingModal}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 px-4 text-sm font-semibold text-white shadow-[0_0_20px_rgba(124,58,237,0.35)] transition hover:from-purple-500 hover:to-indigo-500 hover:shadow-[0_0_28px_rgba(124,58,237,0.45)] active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" aria-hidden />
            Add Property Listing
          </button>
        )}
      </div>

      <PropertyAiSearch
        query={aiQuery}
        running={aiRunning}
        onQueryChange={setAiQuery}
        onRunMatch={runAiMatch}
        inputRef={aiInputRef}
      />

      <div className="flex flex-wrap gap-2">
        <PremiumSelect
          ariaLabel="Filter by property type"
          value={typeFilter}
          onChange={(next) => setTypeFilter(next as TypeFilter)}
          triggerClassName={filterTriggerClass}
          className="min-w-[9rem] flex-1 sm:flex-none"
          options={[
            { value: "all", label: "All Types" },
            ...PROPERTY_TYPES.map((type) => ({ value: type, label: type })),
          ]}
        />

        <PremiumSelect
          ariaLabel="Filter by availability"
          value={statusFilter}
          onChange={(next) => setStatusFilter(next as StatusFilter)}
          triggerClassName={filterTriggerClass}
          className="min-w-[9rem] flex-1 sm:flex-none"
          options={[
            { value: "all", label: "All Listings" },
            { value: "Available", label: "Available" },
            { value: "Sold", label: "Sold" },
          ]}
        />
      </div>

      {listError && (
        <p
          role="alert"
          className="rounded-lg border border-red-900/50 bg-red-950/40 px-3 py-2 text-sm text-red-300"
        >
          {listError}
        </p>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="aspect-[4/5] animate-pulse rounded-xl border border-slate-800 bg-slate-900/40"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className={`rounded-xl border border-dashed border-slate-300 px-6 py-16 text-center dark:border-slate-800 ${PANEL_CARD}`}>
          <p className="text-sm text-slate-400">
            {properties.length === 0
              ? isAdmin
                ? "No listings yet — add your first property to enable AI matching."
                : "No listings in the catalog yet."
              : "No properties match your filters."}
          </p>
          {isAdmin && properties.length === 0 && (
            <button
              type="button"
              onClick={openListingModal}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:from-purple-500 hover:to-indigo-500"
            >
              <Plus className="h-4 w-4" />
              Add Property Listing
            </button>
          )}
        </div>
      ) : (
        <>
          <p className="text-xs text-slate-500">
            {filtered.length} listing{filtered.length === 1 ? "" : "s"}
            {filtered.length !== properties.length ? ` of ${properties.length}` : ""}
            {aiMatchActive && (
              <span className="text-purple-400/90"> · sorted by AI match score</span>
            )}
          </p>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((property) => (
              <PropertyCard
                key={property.property_id}
                property={property}
                currency={tenant?.currency}
                isAdmin={isAdmin}
                busy={busyId === property.property_id}
                matchScore={aiMatchActive ? matchScores[property.property_id] : undefined}
                onEdit={openEditDrawer}
                onToggleStatus={toggleStatus}
                onDelete={handleDelete}
              />
            ))}
          </div>
        </>
      )}

      {isAdmin && claims && (
        <PropertyListingModal
          open={listingModalOpen}
          tenantId={claims.tenantId}
          onClose={() => setListingModalOpen(false)}
        />
      )}

      {isAdmin && (
        <PropertyFormDrawer
          open={drawerOpen}
          mode={drawerMode}
          property={editingProperty}
          currency={tenant?.currency}
          saving={saving}
          feedback={feedback}
          onClose={closeDrawer}
          onSubmit={handleFormSubmit}
        />
      )}
    </div>
  );
}
