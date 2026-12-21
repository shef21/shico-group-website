import { looksLikeFormula, parseCsv, parseNumericCell, sanitizeSpreadsheetCell } from "./spreadsheet";
import type { LineKind, OpsRateCardItem, ParsedBoqItem, QuoteLineInput } from "./types";
import { matchRateCardItem } from "./rate-card";

const UNIT_RE = /^(m2|m²|m3|m³|lm|m|mm|kg|ton|t|bag|bags|drum|dr|l|litre|liter|hour|hr|hrs|day|no|nr|ea|item|sum)$/i;

function normalizeHeader(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function headerRole(value: string): "description" | "quantity" | "unit" | "rate" | null {
  const h = normalizeHeader(value);
  if (!h) return null;
  if (["item", "description", "desc", "particulars", "work", "activity"].includes(h)) {
    return "description";
  }
  if (["qty", "quantity", "qtyno", "amountof"].includes(h) || h === "no") return "quantity";
  if (["unit", "uom", "unitofmeasure"].includes(h)) return "unit";
  if (["rate", "price", "unitprice", "unitrate", "zar", "r"].includes(h)) return "rate";
  return null;
}

function asUnit(value: string): string {
  const t = sanitizeSpreadsheetCell(value).replace(/^'/, "").trim();
  if (UNIT_RE.test(t)) return t.toLowerCase() === "m²" ? "m2" : t.toLowerCase();
  return t.slice(0, 40) || "ea";
}

function asKind(description: string, unit: string): LineKind {
  if (/labour|labor|artisan|hour|hr\b/i.test(`${description} ${unit}`)) return "labour";
  return "material";
}

export function parseBoqRows(rows: string[][]): ParsedBoqItem[] {
  if (rows.length === 0) return [];
  const header = rows[0] ?? [];
  const map: Partial<Record<"description" | "quantity" | "unit" | "rate", number>> = {};
  header.forEach((cell, index) => {
    const role = headerRole(cell);
    if (role && map[role] === undefined) map[role] = index;
  });
  const hasHeader = map.description !== undefined && map.quantity !== undefined;
  const dataRows = hasHeader ? rows.slice(1) : rows;
  const items: ParsedBoqItem[] = [];

  for (const row of dataRows) {
    if (!row.some((c) => c && c.trim())) continue;
    let description = "";
    let quantity: number | null = null;
    let unit = "ea";
    let rate: number | null = null;

    if (hasHeader) {
      description = sanitizeSpreadsheetCell(row[map.description!] ?? "").replace(/^'/, "");
      quantity = parseNumericCell(row[map.quantity!] ?? "");
      unit = asUnit(row[map.unit ?? -1] ?? "ea");
      rate = map.rate !== undefined ? parseNumericCell(row[map.rate] ?? "") : null;
    } else {
      const numericIdx = row.findIndex((c) => parseNumericCell(c) !== null);
      if (numericIdx < 0) continue;
      description = row
        .slice(0, numericIdx)
        .map((c) => sanitizeSpreadsheetCell(c).replace(/^'/, ""))
        .filter(Boolean)
        .join(" ");
      quantity = parseNumericCell(row[numericIdx] ?? "");
      const maybeUnit = row[numericIdx + 1] ?? "";
      unit = UNIT_RE.test(maybeUnit.replace(/^'/, "")) ? asUnit(maybeUnit) : "ea";
      const rateIdx = unit !== "ea" ? numericIdx + 2 : numericIdx + 1;
      rate = parseNumericCell(row[rateIdx] ?? "");
    }

    description = description.slice(0, 300).trim();
    if (!description || looksLikeFormula(description) || quantity === null || quantity <= 0) continue;
    items.push({
      description,
      quantity,
      unit,
      unitPriceZar: rate,
      kind: asKind(description, unit),
    });
    if (items.length >= 200) break;
  }
  return items;
}

export function parseBoqFromText(text: string): ParsedBoqItem[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const csvItems = parseBoqRows(parseCsv(trimmed));
  if (csvItems.length > 0) return csvItems;

  const items: ParsedBoqItem[] = [];
  const lineRe =
    /^(.{3,120}?)\s+(\d+(?:[.,]\d+)?)\s+(m2|m²|m3|m³|lm|m|kg|bag|bags|drum|hour|hr|hrs|no|ea|item)\b(?:\s+(?:R\s*)?(\d+(?:[.,]\d+)?))?/gim;
  let match: RegExpExecArray | null;
  while ((match = lineRe.exec(trimmed))) {
    const description = sanitizeSpreadsheetCell(match[1] ?? "").replace(/^'/, "").trim();
    const quantity = parseNumericCell(match[2] ?? "");
    const unit = asUnit(match[3] ?? "ea");
    const rate = match[4] ? parseNumericCell(match[4]) : null;
    if (!description || quantity === null || quantity <= 0) continue;
    items.push({
      description: description.slice(0, 300),
      quantity,
      unit,
      unitPriceZar: rate,
      kind: asKind(description, unit),
    });
    if (items.length >= 200) break;
  }
  return items;
}

export function boqToQuoteLines(
  items: ParsedBoqItem[],
  rateCard: OpsRateCardItem[]
): QuoteLineInput[] {
  return items.map((item) => {
    const match = matchRateCardItem(item.description, rateCard);
    return {
      description: item.description,
      quantity: item.quantity,
      unit: match?.unit || item.unit,
      unitPriceZar: match?.unit_price_zar ?? item.unitPriceZar ?? 0,
      kind: match?.category === "labour" ? "labour" : item.kind,
      coveragePerUnit: match?.coverage_per_unit ?? null,
      wastePct: 0,
      areaOrMeasure: item.quantity,
    };
  });
}

export function summarizeExtractedText(text: string, maxLen = 280): string {
  const compact = text.replace(/\s+/g, " ").trim();
  if (!compact) return "No readable text in this file.";
  return compact.length <= maxLen ? compact : `${compact.slice(0, maxLen - 1)}…`;
}
