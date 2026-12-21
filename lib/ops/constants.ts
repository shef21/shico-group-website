/** Keep in sync with supabase/migrations/20261221120000_ops_phase1.sql */
export const SHICO_COMPANY_ID = "8c1a0e2e-6b3f-4d9a-9c7e-1f2a3b4c5d6e";

export const SA_VAT_RATE = 0.15;
export const SA_VAT_PERCENT = 15;

export const MAX_VOICE_BYTES = 25 * 1024 * 1024;
export const MAX_DOCUMENT_BYTES = 15 * 1024 * 1024;

export const ALLOWED_DOCUMENT_MIME_TYPES = [
  "application/pdf",
  "text/csv",
  "text/plain",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
] as const;

export const DOCUMENT_KINDS = [
  "pdf",
  "csv",
  "txt",
  "docx",
  "xlsx",
  "jpeg",
  "png",
  "webp",
] as const;

export const DOCUMENT_STATUSES = [
  "uploaded",
  "extracting",
  "extracted",
  "quoted",
  "failed",
  "needs_ocr",
  "generated",
] as const;

export const DOCUMENT_STORAGE_EXTS = [
  "pdf",
  "csv",
  "txt",
  "docx",
  "xlsx",
  "jpg",
  "jpeg",
  "png",
  "webp",
] as const;

export const ALLOWED_AUDIO_MIME_TYPES = [
  "audio/webm",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/mpeg",
  "audio/mp3",
  "audio/mp4",
  "audio/m4a",
  "audio/aac",
  "audio/ogg",
] as const;

export const STAFF_ROLES = ["staff", "admin"] as const;

export const VOICE_SOURCES = ["web", "phone", "handheld"] as const;
export const ROUTING_STATUSES = ["auto_filed", "needs_tag", "assigned"] as const;
export const ENTRY_CATEGORIES = [
  "site_notes",
  "variations",
  "team_alerts",
  "quotes",
  "methodology",
  "safety_file",
] as const;
export const DOC_TYPES = ["quote", "methodology", "safety_file"] as const;
export const QUOTE_STATUSES = ["draft", "approved"] as const;
export const ALERT_SEVERITIES = ["info", "warning", "urgent"] as const;
export const RATE_CARD_CATEGORIES = ["material", "labour", "plant", "other"] as const;

export const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const MIN_DEVICE_API_KEY_LENGTH = 16;

export const METHODOLOGY_PDF_FILENAME = "Shico-Construction-Methodology.pdf";
export const SAFETY_FILE_PDF_FILENAME = "Shico-Site-Safety-File.pdf";

export const DEVICE_API_KEY_HEADERS = ["x-ops-device-key", "x-device-api-key"] as const;
