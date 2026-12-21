import {
  ALLOWED_DOCUMENT_MIME_TYPES,
  DOCUMENT_STORAGE_EXTS,
  MAX_DOCUMENT_BYTES,
  UUID_RE,
} from "./constants";
import type { DocumentKind } from "./types";

export type DocumentUploadOk = {
  ok: true;
  kind: DocumentKind;
  mime: string;
  ext: (typeof DOCUMENT_STORAGE_EXTS)[number];
  originalFilename: string;
};

export type DocumentUploadFail = { ok: false; error: string };

const ZIP_LOCAL_FILE = [0x50, 0x4b, 0x03, 0x04] as const;
const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46] as const; // %PDF
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47] as const;
const JPEG_MAGIC = [0xff, 0xd8, 0xff] as const;
const RIFF = [0x52, 0x49, 0x46, 0x46] as const;

function bytesStartWith(bytes: Uint8Array, sig: readonly number[]): boolean {
  if (bytes.length < sig.length) return false;
  return sig.every((value, index) => bytes[index] === value);
}

function normalizeMime(contentType: string | null | undefined): string {
  return (contentType ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
}

export function isAllowedDocumentMime(contentType: string | null | undefined): boolean {
  const mime = normalizeMime(contentType);
  if (mime === "image/jpg") return true;
  return (ALLOWED_DOCUMENT_MIME_TYPES as readonly string[]).includes(mime);
}

export function sanitizeOriginalFilename(name: string | undefined | null): string {
  const raw = typeof name === "string" ? name : "";
  const noNulls = raw.replace(/\0/g, "");
  const base = noNulls.replace(/\\/g, "/").split("/").pop() ?? "";
  const cleaned = base
    .replace(/[^\w.\- ()[\]]+/g, "_")
    .replace(/^\.+/g, "")
    .trim();
  return (cleaned || "document").slice(0, 180);
}

export function isUnsafeFilename(name: string): boolean {
  if (!name) return true;
  if (name.includes("\0")) return true;
  if (name.includes("..")) return true;
  if (name.includes("/") || name.includes("\\")) return true;
  return false;
}

function looksLikeUtf8Text(bytes: Uint8Array): boolean {
  const sample = bytes.subarray(0, Math.min(bytes.length, 8192));
  for (let i = 0; i < sample.length; i += 1) {
    if (sample[i] === 0) return false;
  }
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(sample);
    return true;
  } catch {
    return false;
  }
}

function zipContainsPath(bytes: Uint8Array, needle: string): boolean {
  const hay = Buffer.from(bytes.subarray(0, Math.min(bytes.length, 256 * 1024))).toString(
    "latin1"
  );
  return hay.includes(needle);
}

export function detectDocumentKind(bytes: Uint8Array): DocumentKind | null {
  if (bytes.length < 8) return null;
  if (bytesStartWith(bytes, PDF_MAGIC)) return "pdf";
  if (bytesStartWith(bytes, PNG_MAGIC)) return "png";
  if (bytesStartWith(bytes, JPEG_MAGIC)) return "jpeg";
  if (
    bytesStartWith(bytes, RIFF) &&
    bytes.length >= 12 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "webp";
  }
  if (bytesStartWith(bytes, ZIP_LOCAL_FILE)) {
    const hasDocx = zipContainsPath(bytes, "word/document.xml");
    const hasXlsx = zipContainsPath(bytes, "xl/workbook.xml");
    if (hasDocx && !hasXlsx) return "docx";
    if (hasXlsx && !hasDocx) return "xlsx";
    return null;
  }
  if (looksLikeUtf8Text(bytes)) {
    const head = Buffer.from(bytes.subarray(0, 4096)).toString("utf8");
    const commaCount = (head.match(/,/g) ?? []).length;
    const newlineCount = (head.match(/\n/g) ?? []).length;
    if (commaCount >= 2 && newlineCount >= 1) return "csv";
    return "txt";
  }
  return null;
}

const MIME_TO_KIND: Record<string, DocumentKind> = {
  "application/pdf": "pdf",
  "text/csv": "csv",
  "text/plain": "txt",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
  "image/jpeg": "jpeg",
  "image/jpg": "jpeg",
  "image/png": "png",
  "image/webp": "webp",
};

const KIND_TO_EXT: Record<DocumentKind, (typeof DOCUMENT_STORAGE_EXTS)[number]> = {
  pdf: "pdf",
  csv: "csv",
  txt: "txt",
  docx: "docx",
  xlsx: "xlsx",
  jpeg: "jpg",
  png: "png",
  webp: "webp",
};

const KIND_TO_MIME: Record<DocumentKind, string> = {
  pdf: "application/pdf",
  csv: "text/csv",
  txt: "text/plain",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

function mimeMatchesKind(mime: string, kind: DocumentKind): boolean {
  if (kind === "csv") return mime === "text/csv" || mime === "text/plain";
  if (kind === "txt") return mime === "text/plain" || mime === "text/csv";
  return MIME_TO_KIND[mime] === kind;
}

export function assertDocumentUpload(input: {
  size: number;
  type: string;
  name?: string;
  bytes: Uint8Array;
}): DocumentUploadOk | DocumentUploadFail {
  if (!input.bytes || typeof input.size !== "number") {
    return { ok: false, error: "A document file is required." };
  }
  if (input.size <= 0 || input.bytes.length <= 0) {
    return { ok: false, error: "Document file is empty." };
  }
  if (input.size > MAX_DOCUMENT_BYTES || input.bytes.length > MAX_DOCUMENT_BYTES) {
    return { ok: false, error: "Document must be 15MB or smaller." };
  }
  if (!isAllowedDocumentMime(input.type)) {
    return {
      ok: false,
      error: "Unsupported file type. Use PDF, CSV, TXT, DOCX, XLSX, JPG, PNG, or WEBP.",
    };
  }

  const mime = normalizeMime(input.type);
  const kind = detectDocumentKind(input.bytes);
  if (!kind) {
    return { ok: false, error: "File contents do not match a supported document type." };
  }
  if (!mimeMatchesKind(mime, kind)) {
    return { ok: false, error: "File contents do not match the declared MIME type." };
  }

  const originalFilename = sanitizeOriginalFilename(input.name);
  if (isUnsafeFilename(input.name ?? "") && originalFilename === "document") {
    // still accept after sanitizing; storage key never uses the client name
  }

  return {
    ok: true,
    kind,
    mime: KIND_TO_MIME[kind],
    ext: KIND_TO_EXT[kind],
    originalFilename,
  };
}

/**
 * Server-only object key. company_id and job_id must already be verified UUIDs.
 * Never interpolates a client filename.
 */
export function documentStorageKey(
  companyId: string,
  jobId: string,
  fileId: string,
  ext: string
): string | null {
  if (!UUID_RE.test(companyId) || !UUID_RE.test(jobId) || !UUID_RE.test(fileId)) {
    return null;
  }
  const safeExt = ext.toLowerCase();
  if (!/^[a-z0-9]+$/.test(safeExt)) return null;
  if (!(DOCUMENT_STORAGE_EXTS as readonly string[]).includes(safeExt)) return null;
  return `${companyId}/${jobId}/${fileId}.${safeExt}`;
}

export function parseStoragePath(
  path: string
): { companyId: string; jobId: string; fileId: string; ext: string } | null {
  const parts = path.split("/");
  if (parts.length !== 3) return null;
  const [companyId, jobId, file] = parts;
  if (!companyId || !jobId || !file) return null;
  const dot = file.lastIndexOf(".");
  if (dot <= 0) return null;
  const fileId = file.slice(0, dot);
  const ext = file.slice(dot + 1);
  if (!UUID_RE.test(companyId) || !UUID_RE.test(jobId) || !UUID_RE.test(fileId)) return null;
  if (!(DOCUMENT_STORAGE_EXTS as readonly string[]).includes(ext)) return null;
  return { companyId, jobId, fileId, ext };
}
