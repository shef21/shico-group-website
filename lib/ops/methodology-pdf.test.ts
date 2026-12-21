import assert from "node:assert/strict";
import { test } from "node:test";
import { PDFDocument } from "pdf-lib";
import { buildMethodologyPdf, isPdfBytes } from "./methodology-pdf";
import { extractPdfText } from "./pdf-text";

test("methodology PDF generation produces valid %PDF- bytes", async () => {
  const bytes = await buildMethodologyPdf({
    title: "Umhlanga drywall package",
    clientName: "Demo Client",
    suburbOrSite: "Umhlanga Ridge",
    scopeNotes: ["Install 40 m2 drywall partitions."],
    safetyNotes: ["PPE and toolbox talk daily."],
    boqLines: ["Drywall partition — 40 m2"],
    programmeNotes: ["Week 1 prepare, week 2 install."],
  });
  assert.equal(isPdfBytes(bytes), true);
  const header = Buffer.from(bytes.subarray(0, 8)).toString("latin1");
  assert.equal(header.startsWith("%PDF-"), true);
  const loaded = await PDFDocument.load(bytes);
  assert.ok(loaded.getPageCount() >= 1);
});

test("uncompressed PDF text extraction reads Tj operators", () => {
  const stream = "BT /F1 12 Tf 10 100 Td (Ceramic tiles 20 m2) Tj ET";
  const body = `%PDF-1.1
1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj
2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 >>endobj
3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Contents 4 0 R >>endobj
4 0 obj<< /Length ${stream.length} >>stream
${stream}
endstream
endobj
trailer<< /Root 1 0 R >>
%%EOF
`;
  const text = extractPdfText(Buffer.from(body));
  assert.match(text, /Ceramic tiles 20 m2/);
});
