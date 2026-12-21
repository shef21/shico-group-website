import assert from "node:assert/strict";
import { test } from "node:test";
import {
  applyMarkupCents,
  applySaVatCents,
  computeQuote,
  formatZar,
  toCents,
} from "./pricing";

test("ZAR math uses cents and 15% SA VAT", () => {
  const quote = computeQuote(
    [
      { description: "Cement", quantity: 10, unit: "bag", unitPriceZar: 118, kind: "material" },
      { description: "Labour", quantity: 4, unit: "hour", unitPriceZar: 280, kind: "labour" },
    ],
    0,
    ["Keep the walkway open.", "Allow for waste.", "VAT included."]
  );

  assert.equal(quote.materialsZar, 1180);
  assert.equal(quote.labourZar, 1120);
  assert.equal(quote.subtotalZar, 2300);
  assert.equal(quote.vatZar, 345);
  assert.equal(quote.totalZar, 2645);
  assert.match(quote.voiceSummaryText, /15 percent VAT/);
});

test("markup applies before VAT, never after", () => {
  const quote = computeQuote(
    [{ description: "Tiles", quantity: 10, unit: "m2", unitPriceZar: 100, kind: "material" }],
    10
  );
  // 1000 + 10% = 1100; VAT 15% of 1100 = 165; total 1265
  assert.equal(quote.markedUpZar, 1100);
  assert.equal(quote.vatZar, 165);
  assert.equal(quote.totalZar, 1265);
  assert.equal(applyMarkupCents(100000, 10), 110000);
  assert.equal(applySaVatCents(110000), 16500);
});

test("waste percentage increases billable quantity before the unit rate", () => {
  const quote = computeQuote(
    [
      {
        description: "Drywall",
        quantity: 20,
        unit: "m2",
        unitPriceZar: 385,
        kind: "material",
        wastePct: 10,
      },
    ],
    0
  );
  assert.equal(quote.lineItems[0]?.quantity, 22);
  assert.equal(quote.materialsZar, 8470);
});

test("coverage converts area into units then money", () => {
  const quote = computeQuote(
    [
      {
        description: "Adhesive",
        quantity: 1,
        unit: "bag",
        unitPriceZar: 89,
        kind: "material",
        coveragePerUnit: 4,
        areaOrMeasure: 20,
        wastePct: 0,
      },
    ],
    0
  );
  assert.equal(quote.lineItems[0]?.quantity, 5);
  assert.equal(quote.materialsZar, 445);
});

test("negative prices and bad floats cannot inflate a total", () => {
  const quote = computeQuote(
    [
      {
        description: "Bad",
        quantity: 2,
        unit: "ea",
        unitPriceZar: -50,
        kind: "material",
      },
    ],
    -5
  );
  assert.equal(quote.totalZar, 0);
  assert.equal(toCents(10.555), 1056);
});

test("formatZar is display-only and does not change cents", () => {
  assert.equal(formatZar(1265), "R1,265.00");
});
