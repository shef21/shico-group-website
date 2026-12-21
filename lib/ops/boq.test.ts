import assert from "node:assert/strict";
import { test } from "node:test";
import { boqToQuoteLines, parseBoqFromText } from "./boq";
import { computeQuote } from "./pricing";
import type { OpsRateCardItem } from "./types";

const rateCard: OpsRateCardItem[] = [
  {
    id: "1",
    company_id: "8c1a0e2e-6b3f-4d9a-9c7e-1f2a3b4c5d6e",
    item_name: "Ceramic wall tiles",
    category: "material",
    unit: "m2",
    unit_price_zar: 195,
    coverage_per_unit: null,
    supplier_source: null,
    source_url: null,
    last_checked_at: null,
    updated_at: "",
  },
  {
    id: "2",
    company_id: "8c1a0e2e-6b3f-4d9a-9c7e-1f2a3b4c5d6e",
    item_name: "Skilled artisan labour",
    category: "labour",
    unit: "hour",
    unit_price_zar: 280,
    coverage_per_unit: null,
    supplier_source: null,
    source_url: null,
    last_checked_at: null,
    updated_at: "",
  },
];

test("BOQ CSV feeds deterministic ZAR math with 15% VAT", () => {
  const text = [
    "Item,Qty,Unit,Rate",
    "Ceramic wall tiles,20,m2,195",
    "Skilled artisan labour,8,hour,280",
  ].join("\n");
  const items = parseBoqFromText(text);
  assert.equal(items.length, 2);
  const lines = boqToQuoteLines(items, rateCard);
  const quote = computeQuote(lines, 0);
  assert.equal(quote.materialsZar, 3900);
  assert.equal(quote.labourZar, 2240);
  assert.equal(quote.subtotalZar, 6140);
  assert.equal(quote.vatZar, 921);
  assert.equal(quote.totalZar, 7061);
});

test("BOQ parser skips formula-injection rows that are not quantities", () => {
  const text = "Item,Qty,Unit\n=cmd,1,ea\nTiles,12,m2\n";
  const items = parseBoqFromText(text);
  assert.equal(items.some((i) => i.description.includes("cmd")), false);
  assert.equal(items[0]?.description, "Tiles");
  assert.equal(items[0]?.quantity, 12);
});
