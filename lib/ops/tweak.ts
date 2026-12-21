import type { ComputedQuoteLine, QuoteLineInput } from "./types";

const PRICE_RE =
  /(?:change|set|make|update)?\s*(.+?)\s+(?:to|at|=)\s*r?\s*([0-9]+(?:[.,][0-9]+)?)/i;
const QTY_RE = /(?:qty|quantity|make)\s+(?:of\s+)?(.+?)\s+(?:to|=)\s*([0-9]+(?:[.,][0-9]+)?)/i;

function normalize(value: string): string {
  return value.toLowerCase().replace(/,/g, "").trim();
}

function findLineIndex(lines: ComputedQuoteLine[], needle: string): number {
  const n = normalize(needle);
  return lines.findIndex((line) => normalize(line.description).includes(n) || n.includes(normalize(line.description)));
}

export function applyTweakInstruction(
  lines: ComputedQuoteLine[],
  instruction: string
): { lines: QuoteLineInput[]; matched: boolean } {
  const next: QuoteLineInput[] = lines.map((line) => ({
    description: line.description,
    quantity: line.quantity,
    unit: line.unit,
    unitPriceZar: line.unitPriceZar,
    kind: line.kind,
    coveragePerUnit: line.coveragePerUnit,
    wastePct: line.wastePct,
  }));

  const qtyMatch = instruction.match(QTY_RE);
  if (qtyMatch) {
    const idx = findLineIndex(lines, qtyMatch[1] ?? "");
    if (idx >= 0) {
      next[idx]!.quantity = Number((qtyMatch[2] ?? "0").replace(",", "."));
      return { lines: next, matched: true };
    }
  }

  const priceMatch = instruction.match(PRICE_RE);
  if (priceMatch) {
    const idx = findLineIndex(lines, priceMatch[1] ?? "");
    if (idx >= 0) {
      next[idx]!.unitPriceZar = Number((priceMatch[2] ?? "0").replace(",", "."));
      return { lines: next, matched: true };
    }
  }

  return { lines: next, matched: false };
}

export function toQuoteInputs(lines: ComputedQuoteLine[]): QuoteLineInput[] {
  return lines.map((line) => ({
    description: line.description,
    quantity: line.quantity,
    unit: line.unit,
    unitPriceZar: line.unitPriceZar,
    kind: line.kind,
    coveragePerUnit: line.coveragePerUnit,
    wastePct: line.wastePct,
  }));
}
