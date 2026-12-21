/** Keep in sync with supabase/migrations/20261221120000_ops_phase1.sql */
export const SHICO_COMPANY_ID = "8c1a0e2e-6b3f-4d9a-9c7e-1f2a3b4c5d6e";

export const SA_VAT_RATE = 0.15;
export const SA_VAT_PERCENT = 15;

export const MAX_VOICE_BYTES = 25 * 1024 * 1024;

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
