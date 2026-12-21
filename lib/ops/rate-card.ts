import type { ProposedQuoteLine } from "./openai";
import type { OpsRateCardItem, QuoteLineInput } from "./types";

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

export function matchRateCardItem(
  name: string,
  rateCard: OpsRateCardItem[]
): OpsRateCardItem | null {
  const needle = normalize(name);
  if (!needle) return null;

  let best: { item: OpsRateCardItem; score: number } | null = null;
  for (const item of rateCard) {
    const hay = normalize(item.item_name);
    if (!hay) continue;
    let score = 0;
    if (hay === needle) score = 1;
    else if (hay.includes(needle) || needle.includes(hay)) score = 0.85;
    else {
      const parts = needle.split(" ").filter((p) => p.length > 2);
      const hits = parts.filter((p) => hay.includes(p)).length;
      score = parts.length ? hits / parts.length : 0;
    }
    if (score >= 0.6 && (!best || score > best.score)) {
      best = { item, score };
    }
  }
  return best?.item ?? null;
}

export function resolveLineAgainstRateCard(
  proposed: ProposedQuoteLine,
  rateCard: OpsRateCardItem[]
): QuoteLineInput {
  const match = matchRateCardItem(
    proposed.rateCardItemName || proposed.description,
    rateCard
  );

  return {
    description: proposed.description,
    quantity: proposed.quantity,
    unit: match?.unit || proposed.unit,
    unitPriceZar: match?.unit_price_zar ?? proposed.suggestedUnitPriceZar ?? 0,
    kind: match?.category === "labour" ? "labour" : proposed.kind,
    coveragePerUnit: match?.coverage_per_unit ?? proposed.coveragePerUnit,
    wastePct: proposed.wastePct,
    areaOrMeasure: proposed.areaOrMeasure,
  };
}

export function heuristicQuoteFromNotes(
  notes: string,
  rateCard: OpsRateCardItem[]
): QuoteLineInput[] {
  const lines: QuoteLineInput[] = [];
  const areaMatch = notes.match(/(\d+(?:\.\d+)?)\s*(m2|m²)/i);
  const drywall = /dry\s*-?\s*wall|partition/i.test(notes);
  const labourHours = notes.match(/(\d+(?:\.\d+)?)\s*(hours?|hrs?)/i);

  if (drywall && areaMatch) {
    const area = Number(areaMatch[1]);
    const item = matchRateCardItem("Drywall partition", rateCard);
    lines.push({
      description: "Drywall partition",
      quantity: area,
      unit: "m2",
      unitPriceZar: item?.unit_price_zar ?? 0,
      kind: "material",
      wastePct: 10,
      areaOrMeasure: area,
      coveragePerUnit: item?.coverage_per_unit,
    });
  }

  if (labourHours) {
    const hours = Number(labourHours[1]);
    const item = matchRateCardItem("Skilled artisan labour", rateCard);
    lines.push({
      description: "Skilled artisan labour",
      quantity: hours,
      unit: "hour",
      unitPriceZar: item?.unit_price_zar ?? 0,
      kind: "labour",
    });
  }

  return lines;
}
