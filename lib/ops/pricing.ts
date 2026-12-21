import { SA_VAT_PERCENT } from "./constants";
import type { ComputedQuoteLine, QuoteLineInput, QuoteTotals } from "./types";

/** Round a ZAR amount to cents (integer) to keep quote math deterministic. */
export function toCents(zar: number): number {
  return Math.round(zar * 100);
}

export function fromCents(cents: number): number {
  return cents / 100;
}

export function formatZar(zar: number): string {
  const cents = toCents(zar);
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  const grouped = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${sign}R${grouped}.${frac}`;
}

function clampWaste(wastePct: number | undefined): number {
  if (!Number.isFinite(wastePct) || wastePct === undefined) return 0;
  if (wastePct < 0) return 0;
  if (wastePct > 100) return 100;
  return wastePct;
}

/**
 * Quantity after coverage + waste.
 * If coveragePerUnit is set, `areaOrMeasure` (fallback: quantity) is divided by coverage.
 */
export function computeBillableQuantity(line: QuoteLineInput): number {
  const waste = clampWaste(line.wastePct);
  const measure =
    line.areaOrMeasure != null && Number.isFinite(line.areaOrMeasure)
      ? line.areaOrMeasure
      : line.quantity;
  const base =
    line.coveragePerUnit && line.coveragePerUnit > 0
      ? measure / line.coveragePerUnit
      : measure;
  const withWaste = base * (1 + waste / 100);
  return Math.round(withWaste * 1000) / 1000;
}

export function computeLineTotalCents(line: QuoteLineInput): {
  quantity: number;
  cents: number;
} {
  const quantity = computeBillableQuantity(line);
  const unitPrice = Number.isFinite(line.unitPriceZar) ? Math.max(0, line.unitPriceZar) : 0;
  const cents = Math.round(quantity * unitPrice * 100);
  return { quantity, cents };
}

export function applyMarkupCents(subtotalCents: number, markupPct: number): number {
  const safeMarkup = Number.isFinite(markupPct) ? Math.max(0, markupPct) : 0;
  const markupBps = Math.round(safeMarkup * 100);
  return Math.round((subtotalCents * (10000 + markupBps)) / 10000);
}

export function applySaVatCents(markedUpCents: number): number {
  return Math.round((markedUpCents * SA_VAT_PERCENT) / 100);
}

export function buildVoiceSummary(input: {
  materialsZar: number;
  labourZar: number;
  totalZar: number;
  bullets: string[];
}): string {
  const bullets = input.bullets.filter(Boolean).slice(0, 3);
  const bulletText = bullets.length ? ` ${bullets.join(" ")}` : "";
  return `Materials ${formatZar(input.materialsZar)}. Labour ${formatZar(input.labourZar)}. Total including 15 percent VAT ${formatZar(input.totalZar)}.${bulletText}`;
}

export function computeQuote(
  lines: QuoteLineInput[],
  markupPct: number,
  summaryBullets: string[] = []
): QuoteTotals {
  const computed: ComputedQuoteLine[] = [];
  let materialsCents = 0;
  let labourCents = 0;

  for (const line of lines) {
    const { quantity, cents } = computeLineTotalCents(line);
    const kind = line.kind === "labour" ? "labour" : "material";
    if (kind === "labour") labourCents += cents;
    else materialsCents += cents;

    computed.push({
      description: line.description,
      quantity,
      unit: line.unit,
      unitPriceZar: Math.round(Math.max(0, line.unitPriceZar) * 100) / 100,
      kind,
      wastePct: clampWaste(line.wastePct),
      coveragePerUnit: line.coveragePerUnit ?? null,
      lineTotalZar: fromCents(cents),
    });
  }

  const subtotalCents = materialsCents + labourCents;
  const markedUpCents = applyMarkupCents(subtotalCents, markupPct);
  const vatCents = applySaVatCents(markedUpCents);
  const totalCents = markedUpCents + vatCents;
  const bullets = summaryBullets
    .map((b) => b.trim())
    .filter(Boolean)
    .slice(0, 3);

  const materialsZar = fromCents(materialsCents);
  const labourZar = fromCents(labourCents);
  const totalZar = fromCents(totalCents);

  return {
    materialsZar,
    labourZar,
    markupPct: Number.isFinite(markupPct) ? Math.max(0, markupPct) : 0,
    subtotalZar: fromCents(subtotalCents),
    markedUpZar: fromCents(markedUpCents),
    vatZar: fromCents(vatCents),
    totalZar,
    lineItems: computed,
    summaryBullets: bullets,
    voiceSummaryText: buildVoiceSummary({
      materialsZar,
      labourZar,
      totalZar,
      bullets,
    }),
  };
}
