"use client";

import { useMemo, useState, type ChangeEvent, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import { INPUT_FIELD, PANEL_CARD, SECTION_LABEL } from "@/lib/tokens/ui-tokens";
import {
  buildWhatsAppPlanMessage,
  computePaymentPlan,
  downPaymentFromPercent,
  formatPlanAmount,
  percentFromDownPayment,
  type DownPaymentMode,
  type TenureMode,
} from "@/lib/payment-plan";
import { useTenant } from "@/lib/tenant-context";

interface PaymentPlanBuilderProps {
  propertyPrice: number;
  priceLabel: string;
  title: string;
  location: string;
}

const NUMBER_SPINNER_HIDE =
  "[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none";

const CALCULATOR_INPUT = `${INPUT_FIELD} ${NUMBER_SPINNER_HIDE} w-full py-2.5 pl-3 text-sm tabular-nums focus:border-indigo-500/50 focus:ring-2 focus:ring-indigo-500/25 dark:focus:border-indigo-400/50 dark:focus:ring-indigo-400/20`;

const BREAKDOWN_TILE =
  "rounded-xl border border-slate-200 bg-slate-50 p-4 text-center dark:border-slate-800 dark:bg-slate-900/60";

const PILL_SWITCH =
  "inline-flex shrink-0 rounded-md border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800/80";

function parseBoundedInput(raw: string, min: number, max: number, fallback: number): number {
  const parsed = parseFloat(raw.replace(/,/g, ""));
  if (Number.isNaN(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function ModePillSwitch<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
}: {
  value: T;
  options: { id: T; label: string }[];
  onChange: (id: T) => void;
  ariaLabel: string;
}) {
  return (
    <div className={PILL_SWITCH} role="group" aria-label={ariaLabel}>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={value === option.id}
          onClick={() => onChange(option.id)}
          className={`rounded px-2 py-0.5 text-[10px] font-semibold transition ${
            value === option.id
              ? "bg-white text-indigo-700 shadow-sm dark:bg-indigo-600/30 dark:text-indigo-200"
              : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function DualNumericField({
  id,
  label,
  value,
  onChange,
  min,
  max,
  placeholder,
  modeSwitch,
  helperText,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  min: number;
  max: number;
  placeholder: string;
  modeSwitch: ReactNode;
  helperText?: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-slate-700 dark:text-slate-300">
        {label}
      </label>
      <div className="relative flex items-center">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step="any"
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          className={`${CALCULATOR_INPUT} pr-16`}
        />
        <div className="absolute right-2 top-1/2 -translate-y-1/2">{modeSwitch}</div>
      </div>
      {helperText && (
        <p className="text-[10px] text-slate-500 dark:text-slate-400">{helperText}</p>
      )}
    </div>
  );
}

export function PaymentPlanBuilder({
  propertyPrice,
  priceLabel,
  title,
  location,
}: PaymentPlanBuilderProps) {
  const tenant = useTenant();
  const currency = tenant?.currency ?? "USD";

  const [downPaymentMode, setDownPaymentMode] = useState<DownPaymentMode>("percent");
  const [tenureMode, setTenureMode] = useState<TenureMode>("years");
  const [downPercentInput, setDownPercentInput] = useState("20");
  const [downAmountInput, setDownAmountInput] = useState("");
  const [tenureInput, setTenureInput] = useState("3");
  const [markupPercentInput, setMarkupPercentInput] = useState("5");
  const [copied, setCopied] = useState(false);

  const downPaymentAmount = useMemo(() => {
    if (downPaymentMode === "amount") {
      return parseBoundedInput(downAmountInput, 0, propertyPrice, 0);
    }
    const percent = parseBoundedInput(downPercentInput, 0, 100, 0);
    return downPaymentFromPercent(propertyPrice, percent);
  }, [downPaymentMode, downAmountInput, downPercentInput, propertyPrice]);

  const downPaymentPercent = useMemo(
    () => percentFromDownPayment(propertyPrice, downPaymentAmount),
    [propertyPrice, downPaymentAmount]
  );

  const tenureMonths = useMemo(() => {
    const raw = parseBoundedInput(tenureInput, 0, tenureMode === "years" ? 10 : 120, 0);
    if (tenureMode === "months") {
      return Math.max(1, Math.min(120, Math.round(raw)));
    }
    return Math.max(1, Math.min(120, Math.round(raw * 12)));
  }, [tenureInput, tenureMode]);

  const annualMarkupPercent = useMemo(
    () => parseBoundedInput(markupPercentInput, 0, 25, 0),
    [markupPercentInput]
  );

  const breakdown = useMemo(
    () =>
      computePaymentPlan({
        propertyPrice,
        downPaymentAmount,
        tenureMonths,
        annualMarkupPercent,
      }),
    [propertyPrice, downPaymentAmount, tenureMonths, annualMarkupPercent]
  );

  function handleDownPaymentModeChange(mode: DownPaymentMode) {
    if (mode === downPaymentMode) return;
    if (mode === "amount") {
      setDownAmountInput(String(downPaymentAmount));
    } else {
      setDownPercentInput(
        downPaymentPercent % 1 === 0
          ? String(Math.round(downPaymentPercent))
          : downPaymentPercent.toFixed(1)
      );
    }
    setDownPaymentMode(mode);
  }

  function handleTenureModeChange(mode: TenureMode) {
    if (mode === tenureMode) return;
    if (mode === "months") {
      setTenureInput(String(tenureMonths));
    } else {
      const years = tenureMonths / 12;
      setTenureInput(years % 1 === 0 ? String(years) : years.toFixed(1));
    }
    setTenureMode(mode);
  }

  const formatAmount = (amount: number) => formatPlanAmount(amount, currency);

  const downPaymentHelper =
    downPaymentMode === "percent"
      ? `≈ ${formatAmount(downPaymentAmount)} absolute`
      : propertyPrice > 0
        ? `≈ ${downPaymentPercent.toFixed(1)}% of ${priceLabel}`
        : "Enter listing price to derive percentage";

  const tenureHelper =
    tenureMode === "years"
      ? `${tenureMonths} monthly installments (${tenureMonths / 12} ${tenureMonths / 12 === 1 ? "year" : "years"})`
      : `${(tenureMonths / 12).toFixed(2).replace(/\.?0+$/, "")} year equivalent for markup`;

  async function handleCopy() {
    const message = buildWhatsAppPlanMessage({
      title,
      currency,
      downPaymentMode,
      downPaymentAmount: breakdown.downPaymentAmount,
      downPaymentPercent: breakdown.downPaymentPercent,
      tenureMode,
      tenureMonths: breakdown.tenureMonths,
      annualMarkupPercent,
      installmentAmount: breakdown.installmentAmount,
    });

    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = message;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  }

  return (
    <section className={`w-full p-4 sm:p-6 ${PANEL_CARD}`}>
      <div className="mb-6">
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
          Custom Payment Plan Calculator
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Based on listing price{" "}
          <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-300">
            {priceLabel}
          </span>
          {location ? ` · ${location}` : ""}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <DualNumericField
          id="down-payment"
          label="Down Payment"
          value={downPaymentMode === "percent" ? downPercentInput : downAmountInput}
          onChange={(e) =>
            downPaymentMode === "percent"
              ? setDownPercentInput(e.target.value)
              : setDownAmountInput(e.target.value)
          }
          min={0}
          max={downPaymentMode === "percent" ? 100 : propertyPrice}
          placeholder={downPaymentMode === "percent" ? "20" : "22000000"}
          helperText={downPaymentHelper}
          modeSwitch={
            <ModePillSwitch
              ariaLabel="Down payment unit"
              value={downPaymentMode}
              options={[
                { id: "percent", label: "%" },
                { id: "amount", label: currency },
              ]}
              onChange={handleDownPaymentModeChange}
            />
          }
        />

        <DualNumericField
          id="tenure"
          label="Tenure / Duration"
          value={tenureInput}
          onChange={(e) => setTenureInput(e.target.value)}
          min={1}
          max={tenureMode === "years" ? 10 : 120}
          placeholder={tenureMode === "years" ? "3" : "36"}
          helperText={tenureHelper}
          modeSwitch={
            <ModePillSwitch
              ariaLabel="Tenure unit"
              value={tenureMode}
              options={[
                { id: "years", label: "Yrs" },
                { id: "months", label: "Mos" },
              ]}
              onChange={handleTenureModeChange}
            />
          }
        />

        <div className="flex min-w-0 flex-col gap-1.5">
          <label
            htmlFor="annual-markup"
            className="text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Annual Markup / Profit Rate
          </label>
          <div className="relative">
            <input
              id="annual-markup"
              type="number"
              inputMode="decimal"
              min={0}
              max={25}
              step="any"
              value={markupPercentInput}
              onChange={(e) => setMarkupPercentInput(e.target.value)}
              placeholder="5"
              className={`${CALCULATOR_INPUT} pr-9`}
            />
            <span
              aria-hidden
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-400 dark:text-slate-500"
            >
              %
            </span>
          </div>
          <p className="text-[10px] text-slate-400 dark:text-slate-500">Range: 0–25 %</p>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className={BREAKDOWN_TILE}>
          <p className={SECTION_LABEL}>Down Payment</p>
          <p className="mt-2 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
            {formatAmount(breakdown.downPaymentAmount)}
          </p>
          <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
            {breakdown.downPaymentPercent.toFixed(1)}% of {priceLabel}
          </p>
        </div>
        <div className={BREAKDOWN_TILE}>
          <p className={SECTION_LABEL}>Total Installments</p>
          <p className="mt-2 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
            {breakdown.totalInstallments}
          </p>
          <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
            {tenureMode === "months"
              ? `${breakdown.tenureMonths} months`
              : `${breakdown.tenureMonths / 12} ${breakdown.tenureMonths / 12 === 1 ? "year" : "years"} × 12`}
          </p>
        </div>
        <div className={BREAKDOWN_TILE}>
          <p className={`${SECTION_LABEL} text-purple-700 dark:text-purple-400/80`}>Per Month</p>
          <p className="mt-2 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
            {formatAmount(breakdown.installmentAmount)}
          </p>
          <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
            Markup fee {formatAmount(breakdown.totalMarkupFee)}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => void handleCopy()}
        className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700 transition hover:bg-emerald-100 dark:bg-emerald-600/20 dark:text-emerald-400 dark:hover:bg-emerald-600/30"
      >
        {copied ? (
          <>
            <Check className="h-4 w-4" aria-hidden />
            Copied!
          </>
        ) : (
          <>
            <Copy className="h-4 w-4" aria-hidden />
            Copy WhatsApp Plan
          </>
        )}
      </button>
    </section>
  );
}
