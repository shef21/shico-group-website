import assert from "node:assert/strict";
import { test } from "node:test";
import {
  looksLikeFormula,
  parseCsv,
  parseNumericCell,
  sanitizeSpreadsheetCell,
} from "./spreadsheet";

test("CSV formula-injection cells are neutralized and never evaluated", () => {
  assert.equal(looksLikeFormula("=cmd|' /C calc'!A0"), true);
  assert.equal(looksLikeFormula("+2+3"), true);
  assert.equal(looksLikeFormula("@SUM(A1)"), true);
  assert.equal(looksLikeFormula("-HYPERLINK()"), true);
  assert.equal(looksLikeFormula("20"), false);
  assert.equal(sanitizeSpreadsheetCell("=1+1"), "'=1+1");
  assert.equal(parseNumericCell("=1+1"), null);
  assert.equal(parseNumericCell("118.00"), 118);
  assert.equal(parseNumericCell("R 89"), 89);

  const rows = parseCsv('Item,Qty,Rate\nCement,10,118\n"=cmd|calc",1,0\n');
  assert.equal(rows[1]?.[0], "Cement");
  assert.equal(rows[2]?.[0], "'=cmd|calc");
  assert.equal(parseNumericCell(rows[2]?.[0]), null);
});
