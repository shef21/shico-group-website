import assert from "node:assert/strict";
import { test } from "node:test";
import { PDFDocument } from "pdf-lib";
import { buildSafetyFilePdf, isPdfBytes } from "./safety-file-pdf";
import { buildHiraRows, inferSafetyTrades } from "./safety-profile";

test("safety file PDF is valid %PDF- with OHS/HIRA metadata", async () => {
  const bytes = await buildSafetyFilePdf({
    title: "Umhlanga roof waterproofing",
    clientName: "Tenant Co",
    suburbOrSite: "Umhlanga Ridge",
    scopeText: "Torch-on waterproofing at heights with solvent primer.",
    safetyNotes: ["Scaffold tagged. Harness on."],
    emergencyNotes: [],
  });
  assert.equal(isPdfBytes(bytes), true);
  assert.equal(Buffer.from(bytes.subarray(0, 5)).toString("latin1"), "%PDF-");
  const loaded = await PDFDocument.load(bytes);
  assert.ok(loaded.getPageCount() >= 1);
  const subject = loaded.getSubject() ?? "";
  const title = loaded.getTitle() ?? "";
  assert.match(subject, /OHS Act 85 of 1993/);
  assert.match(subject, /HIRA/);
  assert.match(title, /Safety File/i);
});

test("roof and solvent scope produce fall and chemical HIRA rows", () => {
  const trades = inferSafetyTrades("roof waterproofing at heights with solvent primer");
  assert.ok(trades.includes("roof"));
  assert.ok(trades.includes("heights") || trades.includes("chemical"));
  const rows = buildHiraRows(trades);
  const blob = rows.map((r) => `${r.hazard} ${r.control}`).join(" ");
  assert.match(blob, /Fall|height/i);
  assert.match(blob, /HIRA|CR 10|solvent|SDS|chemical|Fire/i);
});

test("epoxy flooring adds chemical HIRA controls", () => {
  const trades = inferSafetyTrades("epoxy flooring in the basement");
  assert.ok(trades.includes("epoxy"));
  const rows = buildHiraRows(trades);
  assert.ok(rows.some((r) => /epoxy|chemical|solvent/i.test(`${r.hazard} ${r.control}`)));
});
