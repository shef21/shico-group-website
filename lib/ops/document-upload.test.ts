import assert from "node:assert/strict";
import { test } from "node:test";
import { zipSync, strToU8 } from "fflate";
import { MAX_DOCUMENT_BYTES, SHICO_COMPANY_ID } from "./constants";
import {
  assertDocumentUpload,
  detectDocumentKind,
  documentStorageKey,
  isAllowedDocumentMime,
  parseStoragePath,
  sanitizeOriginalFilename,
} from "./document-upload";

function pdfBytes(label = "BOQ"): Uint8Array {
  const body = `%PDF-1.4\n1 0 obj<<>>endobj\n${label}\n%%EOF\n`;
  return new Uint8Array(Buffer.from(body));
}

test("audio-like and video MIME types are rejected for documents", () => {
  assert.equal(isAllowedDocumentMime("application/pdf"), true);
  assert.equal(isAllowedDocumentMime("video/mp4"), false);
  assert.equal(isAllowedDocumentMime("application/octet-stream"), false);
  assert.equal(isAllowedDocumentMime("audio/webm"), false);
});

test("magic bytes must match MIME; path traversal names never enter the storage key", () => {
  const pdf = pdfBytes();
  const ok = assertDocumentUpload({
    size: pdf.length,
    type: "application/pdf",
    name: "../../../etc/passwd.pdf",
    bytes: pdf,
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.kind, "pdf");
    assert.equal(ok.originalFilename.includes(".."), false);
    assert.equal(ok.originalFilename.includes("/"), false);
  }

  const spoofed = assertDocumentUpload({
    size: pdf.length,
    type: "image/png",
    name: "x.png",
    bytes: pdf,
  });
  assert.equal(spoofed.ok, false);

  const huge = assertDocumentUpload({
    size: MAX_DOCUMENT_BYTES + 1,
    type: "application/pdf",
    name: "x.pdf",
    bytes: pdf,
  });
  assert.equal(huge.ok, false);

  const octet = assertDocumentUpload({
    size: pdf.length,
    type: "application/octet-stream",
    name: "x.pdf",
    bytes: pdf,
  });
  assert.equal(octet.ok, false);
});

test("JPEG magic is required; empty files fail", () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const ok = assertDocumentUpload({
    size: jpeg.length,
    type: "image/jpeg",
    name: "site.jpg",
    bytes: jpeg,
  });
  assert.equal(ok.ok, true);
  const empty = assertDocumentUpload({
    size: 0,
    type: "application/pdf",
    name: "x.pdf",
    bytes: new Uint8Array(),
  });
  assert.equal(empty.ok, false);
});

test("DOCX/XLSX zip magic must contain the Office document part", () => {
  const docx = zipSync({
    "word/document.xml": strToU8("<w:document><w:t>tiles</w:t></w:document>"),
    "[Content_Types].xml": strToU8("<Types/>"),
  });
  const xlsx = zipSync({
    "xl/workbook.xml": strToU8("<workbook/>"),
    "[Content_Types].xml": strToU8("<Types/>"),
  });
  const randomZip = zipSync({ "readme.txt": strToU8("nope") });

  assert.equal(detectDocumentKind(docx), "docx");
  assert.equal(detectDocumentKind(xlsx), "xlsx");
  assert.equal(detectDocumentKind(randomZip), null);

  const docxOk = assertDocumentUpload({
    size: docx.length,
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    name: "boq.docx",
    bytes: docx,
  });
  assert.equal(docxOk.ok, true);
});

test("storage keys are server UUIDs only and reject traversal", () => {
  const jobId = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
  const fileId = "11111111-2222-4333-8444-555555555555";
  const key = documentStorageKey(SHICO_COMPANY_ID, jobId, fileId, "pdf");
  assert.equal(key, `${SHICO_COMPANY_ID}/${jobId}/${fileId}.pdf`);
  assert.equal(documentStorageKey(SHICO_COMPANY_ID, jobId, fileId, "../pdf"), null);
  assert.equal(documentStorageKey("not-a-uuid", jobId, fileId, "pdf"), null);
  assert.equal(parseStoragePath(key ?? "")?.jobId, jobId);
  assert.equal(sanitizeOriginalFilename("..\\..\\secret.csv"), "secret.csv");
});
