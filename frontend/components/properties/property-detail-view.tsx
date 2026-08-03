"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowLeft,
  Bath,
  Bed,
  Calendar,
  Car,
  Download,
  MapPin,
  MessageCircle,
  Sparkles,
  Square,
} from "lucide-react";
import type { PropertyDetailContent } from "@/lib/property-detail-enrichment";
import { exportLuxuryBrochure } from "@/lib/luxury-brochure-export";
import { PaymentPlanBuilder } from "@/components/properties/payment-plan-builder";
import { GLASS_PANEL, SECTION_LABEL } from "@/lib/tokens/ui-tokens";
import { formatBudget, useTenant } from "@/lib/tenant-context";
import type { Property } from "@/lib/properties";

interface PropertyDetailViewProps {
  property: Property;
  detail: PropertyDetailContent;
  currency?: string;
}

const SPEC_TILE =
  "flex flex-col items-center justify-center rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:border-purple-500/30 dark:border-slate-800/40 dark:bg-slate-950/40 dark:hover:border-purple-500/20";

const SECTION_HEADING = "text-lg font-extrabold text-slate-900 dark:text-white";

function SpecTile({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Bed;
  label: string;
  value: string | number;
}) {
  return (
    <div className={SPEC_TILE}>
      <Icon className="mb-2 h-5 w-5 text-purple-600 dark:text-purple-400" aria-hidden />
      <p className="text-lg font-semibold tabular-nums text-slate-900 dark:text-white">{value}</p>
      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{label}</p>
    </div>
  );
}

export function PropertyDetailView({ property, detail, currency }: PropertyDetailViewProps) {
  const router = useRouter();
  const tenant = useTenant();
  const [pitchSent, setPitchSent] = useState(false);
  const [brochureGenerating, setBrochureGenerating] = useState(false);
  const [brochureError, setBrochureError] = useState<string | null>(null);

  const priceLabel =
    formatBudget(property.price, currency) ?? property.price.toLocaleString();

  async function handleExportBrochure() {
    setBrochureError(null);
    setBrochureGenerating(true);
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 1200));
      await exportLuxuryBrochure({
        property,
        detail,
        priceLabel,
        companyName: tenant?.company_name,
      });
    } catch (err) {
      setBrochureError(
        err instanceof Error ? err.message : "Could not generate the brochure."
      );
    } finally {
      setBrochureGenerating(false);
    }
  }

  return (
    <div className="w-full">
      {/* Cinematic hero — overflow-hidden only clips the parallax image */}
      <section className="group relative h-[60vh] w-full overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={detail.heroImage}
          alt={detail.displayTitle}
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1.2s] ease-out group-hover:scale-[1.06]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/40 via-transparent to-transparent" />

        <div className="absolute left-4 top-4 z-10 flex flex-wrap items-center gap-2 sm:left-6 lg:left-8">
          <Link
            href="/dashboard/properties"
            className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-slate-950/50 px-3 py-2 text-sm text-slate-300 backdrop-blur-md transition hover:border-white/20 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Catalog
          </Link>
          <button
            type="button"
            onClick={() => void handleExportBrochure()}
            disabled={brochureGenerating}
            className="inline-flex items-center gap-2 rounded-lg border border-purple-500/30 bg-slate-900/40 px-3 py-2 text-sm text-slate-200 backdrop-blur-md transition hover:bg-purple-600/20 disabled:cursor-wait disabled:opacity-70"
          >
            <Download className="h-4 w-4 shrink-0 text-purple-400" aria-hidden />
            {brochureGenerating ? "Generating Brochure…" : "Export Luxury Brochure"}
          </button>
        </div>

        <div className="absolute bottom-0 left-0 z-10 w-full p-6 sm:p-8 lg:p-10">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-slate-950/60 px-3 py-1 text-xs font-medium text-slate-300 backdrop-blur-md">
            <MapPin className="h-3.5 w-3.5 text-cyan-400" aria-hidden />
            {property.location}
          </span>
          <h1 className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight text-white sm:text-4xl lg:text-5xl">
            {detail.displayTitle}
          </h1>
          <p className="mt-2 font-mono text-xl font-bold tabular-nums text-purple-300 sm:text-2xl">
            {priceLabel}
          </p>
          {brochureError && (
            <p className="mt-2 max-w-md text-xs text-red-400" role="alert">
              {brochureError}
            </p>
          )}
        </div>
      </section>

      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <SpecTile icon={Bed} label="Bedrooms" value={detail.specs.bedrooms} />
          <SpecTile icon={Bath} label="Bathrooms" value={detail.specs.bathrooms} />
          <SpecTile icon={Square} label="Area Size" value={detail.specs.area} />
          <SpecTile icon={Car} label="Parking" value={detail.specs.parking} />
        </div>

        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-8">
            <section>
              <h2 className={SECTION_HEADING}>Architectural Overview</h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-700 sm:text-base dark:text-slate-300">
                {detail.description}
              </p>
            </section>

            <PaymentPlanBuilder
              propertyPrice={property.price}
              priceLabel={priceLabel}
              title={detail.displayTitle}
              location={property.location}
            />

            <section>
              <h2 className={SECTION_HEADING}>Media Gallery</h2>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {detail.gallery.map((src, index) => (
                  <div
                    key={src}
                    className="group/gallery relative aspect-[4/3] overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={src}
                      alt={`${detail.displayTitle} view ${index + 1}`}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover/gallery:scale-105"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/50 to-transparent opacity-0 transition group-hover/gallery:opacity-100" />
                  </div>
                ))}
              </div>
            </section>
          </div>

          <aside className="lg:sticky lg:top-6 lg:z-10 lg:self-start">
            <div className={`p-6 ${GLASS_PANEL}`}>
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-purple-600 dark:text-purple-400" aria-hidden />
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  AI Agent Copilot
                </h2>
              </div>

              <p className={`mt-4 ${SECTION_LABEL}`}>AI Summary</p>
              <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-400">
                {detail.aiSummary}
              </p>

              <div className="mt-4 rounded-lg border border-emerald-500/25 bg-emerald-50 px-3 py-2.5 dark:border-emerald-500/20 dark:bg-emerald-500/5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-500/80">
                  Top Match
                </p>
                <p className="mt-1 text-sm font-medium text-emerald-800 dark:text-emerald-300">
                  {detail.matchedLeadProfile}
                </p>
              </div>

              <div className="mt-6 flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => void handleExportBrochure()}
                  disabled={brochureGenerating}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-purple-500/30 bg-purple-50 px-4 py-3 text-sm font-medium text-purple-800 transition hover:bg-purple-100 disabled:cursor-wait disabled:opacity-70 dark:bg-slate-900/40 dark:text-slate-200 dark:hover:bg-purple-600/20"
                >
                  <Download className="h-4 w-4 text-purple-600 dark:text-purple-400" aria-hidden />
                  {brochureGenerating ? "Generating Brochure…" : "Export Luxury Brochure"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPitchSent(true);
                    window.setTimeout(() => setPitchSent(false), 2500);
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 px-4 py-3 text-sm font-medium text-white shadow-[0_0_20px_rgba(139,92,246,0.25)] transition hover:from-purple-500 hover:to-indigo-500"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden />
                  {pitchSent ? "Pitch Generated ✓" : "Generate WhatsApp Pitch"}
                </button>
                <button
                  type="button"
                  onClick={() => router.push("/dashboard/calendar")}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-800 dark:hover:text-white"
                >
                  <Calendar className="h-4 w-4" aria-hidden />
                  Schedule Tour
                </button>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
