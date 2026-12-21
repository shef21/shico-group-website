import "server-only";

import { boqToQuoteLines, parseBoqFromText, summarizeExtractedText } from "./boq";
import { extractBoqFromUntrustedDocument } from "./openai";
import { computeQuote } from "./pricing";
import { resolveLineAgainstRateCard } from "./rate-card";
import type { OpsRateCardItem, ParsedBoqItem, QuoteLineInput, QuoteTotals } from "./types";

export async function scanTextToQuote(input: {
  text: string;
  rateCard: OpsRateCardItem[];
  markupPct: number;
}): Promise<{
  parsedBoq: ParsedBoqItem[];
  totals: QuoteTotals | null;
  openai: { configured: boolean; message?: string };
}> {
  const parsedBoq = parseBoqFromText(input.text);
  const proposed = await extractBoqFromUntrustedDocument({
    documentText: input.text,
    rateCardNames: input.rateCard.map((r) => r.item_name),
  });

  let lineInputs: QuoteLineInput[] = [];
  let bullets: string[] = [];
  let markup = input.markupPct;
  let openai: { configured: boolean; message?: string };

  if (proposed.ok) {
    openai = { configured: true };
    lineInputs = proposed.quote.lineItems.map((line) =>
      resolveLineAgainstRateCard(line, input.rateCard)
    );
    bullets = proposed.quote.summaryBullets;
    if (input.markupPct === 0) markup = proposed.quote.markupPct;
  } else {
    openai = { configured: false, message: proposed.message };
    lineInputs = boqToQuoteLines(parsedBoq, input.rateCard);
    bullets = [
      "Draft built from the uploaded bill of quantities.",
      "Review every quantity before approving.",
      "Totals include 15% South African VAT.",
    ];
  }

  if (lineInputs.length === 0) {
    return { parsedBoq, totals: null, openai };
  }

  const totals = computeQuote(lineInputs, markup, bullets);
  return { parsedBoq, totals, openai };
}

export { summarizeExtractedText };
