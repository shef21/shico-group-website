import assert from "node:assert/strict";
import { test } from "node:test";
import { applyTweakInstruction } from "./tweak";
import { computeQuote } from "./pricing";

test("tweak instruction updates a matching unit price then math is recomputed by computeQuote", () => {
  const original = computeQuote(
    [{ description: "Drywall partition", quantity: 20, unit: "m2", unitPriceZar: 385, kind: "material" }],
    0
  );
  const tweaked = applyTweakInstruction(original.lineItems, "change drywall to R420");
  assert.equal(tweaked.matched, true);
  const next = computeQuote(tweaked.lines, 0);
  assert.equal(next.lineItems[0]?.unitPriceZar, 420);
  assert.equal(next.materialsZar, 8400);
});
