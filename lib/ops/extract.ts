import type { DocumentKind } from "./types";
import { extractPdfText } from "./pdf-text";
import { extractDocxText, extractPlainOrCsvText, extractXlsxText } from "./office-text";

export function extractDocumentText(kind: DocumentKind, bytes: Uint8Array): string {
  if (kind === "pdf") return extractPdfText(bytes);
  if (kind === "docx") return extractDocxText(bytes);
  if (kind === "xlsx") return extractXlsxText(bytes);
  if (kind === "csv") return extractPlainOrCsvText(bytes, "csv");
  if (kind === "txt") return extractPlainOrCsvText(bytes, "txt");
  return "";
}

export function needsOcr(kind: DocumentKind, text: string): boolean {
  if (kind === "jpeg" || kind === "png" || kind === "webp") return true;
  if (kind === "pdf" && text.trim().length < 40) return true;
  return false;
}
