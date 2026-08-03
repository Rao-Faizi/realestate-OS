export type DownPaymentMode = "percent" | "amount";
export type TenureMode = "years" | "months";

export interface PaymentPlanInput {
  propertyPrice: number;
  downPaymentAmount: number;
  tenureMonths: number;
  annualMarkupPercent: number;
}

export interface PaymentPlanBreakdown {
  downPaymentAmount: number;
  downPaymentPercent: number;
  principalRemaining: number;
  totalMarkupFee: number;
  totalInstallments: number;
  tenureMonths: number;
  installmentAmount: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Compact luxury notation for South Asian currencies (Crore / Lakh). */
function formatSouthAsianCompact(amount: number, code: string): string | null {
  const abs = Math.abs(amount);
  if (abs >= 10_000_000) {
    const crore = amount / 10_000_000;
    const formatted = crore >= 10 ? crore.toFixed(1) : crore.toFixed(2);
    return `${code} ${formatted.replace(/\.?0+$/, "")} Cr`;
  }
  if (abs >= 100_000) {
    const lakh = amount / 100_000;
    return `${code} ${lakh.toFixed(1).replace(/\.0$/, "")} L`;
  }
  return null;
}

/** Format payment-plan amounts using the tenant's active currency code. */
export function formatPlanAmount(amount: number, currency?: string): string {
  const code = currency || "USD";
  if (code === "PKR" || code === "INR") {
    const compact = formatSouthAsianCompact(amount, code);
    if (compact) return compact;
  }
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${code} ${Math.round(amount).toLocaleString()}`;
  }
}

export function percentFromDownPayment(propertyPrice: number, downPaymentAmount: number): number {
  if (propertyPrice <= 0) return 0;
  return clamp((downPaymentAmount / propertyPrice) * 100, 0, 100);
}

export function downPaymentFromPercent(propertyPrice: number, downPaymentPercent: number): number {
  return Math.round(propertyPrice * (clamp(downPaymentPercent, 0, 100) / 100));
}

/**
 * Payment plan with annual markup on principal remaining after down payment.
 * Markup uses tenure as a year fraction (months / 12).
 * Monthly installment = (principal + total markup) / tenureMonths.
 */
export function computePaymentPlan(input: PaymentPlanInput): PaymentPlanBreakdown {
  const propertyPrice = Math.max(0, input.propertyPrice);
  const downPaymentAmount = clamp(Math.round(input.downPaymentAmount), 0, propertyPrice);
  const downPaymentPercent = percentFromDownPayment(propertyPrice, downPaymentAmount);
  const tenureMonths = clamp(Math.round(input.tenureMonths), 1, 120);
  const yearsFraction = tenureMonths / 12;
  const annualMarkupPercent = clamp(input.annualMarkupPercent, 0, 25);

  const principalRemaining = Math.max(0, propertyPrice - downPaymentAmount);
  const totalMarkupFee = Math.round(
    principalRemaining * (annualMarkupPercent / 100) * yearsFraction
  );
  const totalInstallments = tenureMonths;
  const installmentAmount =
    totalInstallments > 0
      ? Math.round((principalRemaining + totalMarkupFee) / totalInstallments)
      : 0;

  return {
    downPaymentAmount,
    downPaymentPercent,
    principalRemaining,
    totalMarkupFee,
    totalInstallments,
    tenureMonths,
    installmentAmount,
  };
}

export function buildWhatsAppPlanMessage(params: {
  title: string;
  currency?: string;
  downPaymentMode: DownPaymentMode;
  downPaymentAmount: number;
  downPaymentPercent: number;
  tenureMode: TenureMode;
  tenureMonths: number;
  annualMarkupPercent: number;
  installmentAmount: number;
}): string {
  const formatAmount = (amount: number) => formatPlanAmount(amount, params.currency);

  const downPaymentLabel =
    params.downPaymentMode === "amount"
      ? `Down Payment: ${formatAmount(params.downPaymentAmount)} (${params.downPaymentPercent.toFixed(1)}%)`
      : `Down Payment: ${params.downPaymentPercent.toFixed(1)}% (${formatAmount(params.downPaymentAmount)})`;

  const tenureLabel =
    params.tenureMode === "months"
      ? `Tenure: ${params.tenureMonths} Months`
      : `Tenure: ${params.tenureMonths / 12} ${params.tenureMonths / 12 === 1 ? "Year" : "Years"}`;

  return [
    `Property: ${params.title}`,
    downPaymentLabel,
    tenureLabel,
    `Annual Markup: ${params.annualMarkupPercent}%`,
    `Per Month: ${formatAmount(params.installmentAmount)}`,
  ].join(" | ");
}
