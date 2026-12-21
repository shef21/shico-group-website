import {
  ALLOWED_AUDIO_MIME_TYPES,
  ALERT_SEVERITIES,
  DOC_TYPES,
  ENTRY_CATEGORIES,
  MAX_VOICE_BYTES,
  QUOTE_STATUSES,
  RATE_CARD_CATEGORIES,
  UUID_RE,
  VOICE_SOURCES,
} from "./constants";
import type { AlertSeverity, LineKind, VoiceSource } from "./types";

export function asObject(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

export function asString(value: unknown, maxLen: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLen) return null;
  return trimmed;
}

export function asUuid(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return UUID_RE.test(value) ? value : null;
}

export function asFiniteNumber(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return value;
}

export function asNonNegativeNumber(value: unknown): number | null {
  const n = asFiniteNumber(value);
  if (n === null || n < 0) return null;
  return n;
}

export function asBoolean(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

export function asStringArray(value: unknown, maxItems: number, maxLen: number): string[] | null {
  if (!Array.isArray(value)) return null;
  if (value.length > maxItems) return null;
  const out: string[] = [];
  for (const item of value) {
    const s = asString(item, maxLen);
    if (!s) return null;
    out.push(s);
  }
  return out;
}

export function isAllowedAudioMime(contentType: string | null | undefined): boolean {
  if (!contentType) return false;
  const mime = contentType.split(";")[0]?.trim().toLowerCase() ?? "";
  return (ALLOWED_AUDIO_MIME_TYPES as readonly string[]).includes(mime);
}

export function assertAudioUpload(file: {
  size: number;
  type: string;
  name?: string;
}): { ok: true; mime: string } | { ok: false; error: string } {
  if (!file || typeof file.size !== "number") {
    return { ok: false, error: "Audio file is required." };
  }
  if (file.size <= 0) {
    return { ok: false, error: "Audio file is empty." };
  }
  if (file.size > MAX_VOICE_BYTES) {
    return { ok: false, error: "Audio file must be 25MB or smaller." };
  }
  if (!isAllowedAudioMime(file.type)) {
    return {
      ok: false,
      error: "Unsupported audio type. Use webm, wav, mp3, mp4, m4a, aac, or ogg.",
    };
  }
  const mime = file.type.split(";")[0]!.trim().toLowerCase();
  return { ok: true, mime };
}

export function parseVoiceSource(value: unknown): VoiceSource {
  if (typeof value === "string" && (VOICE_SOURCES as readonly string[]).includes(value)) {
    return value as VoiceSource;
  }
  return "web";
}

export function isEntryCategory(value: unknown): value is (typeof ENTRY_CATEGORIES)[number] {
  return typeof value === "string" && (ENTRY_CATEGORIES as readonly string[]).includes(value);
}

export function isDocType(value: unknown): value is (typeof DOC_TYPES)[number] {
  return typeof value === "string" && (DOC_TYPES as readonly string[]).includes(value);
}

export function isQuoteStatus(value: unknown): value is (typeof QUOTE_STATUSES)[number] {
  return typeof value === "string" && (QUOTE_STATUSES as readonly string[]).includes(value);
}

export function isAlertSeverity(value: unknown): value is AlertSeverity {
  return typeof value === "string" && (ALERT_SEVERITIES as readonly string[]).includes(value);
}

export function isRateCardCategory(
  value: unknown
): value is (typeof RATE_CARD_CATEGORIES)[number] {
  return typeof value === "string" && (RATE_CARD_CATEGORIES as readonly string[]).includes(value);
}

export function asLineKind(value: unknown): LineKind | null {
  return value === "material" || value === "labour" ? value : null;
}

export function sanitizeLineItemPatch(value: unknown): {
  description?: string;
  quantity?: number;
  unit?: string;
  unitPriceZar?: number;
  kind?: LineKind;
  wastePct?: number;
} | null {
  const obj = asObject(value);
  if (!obj) return null;
  const patch: {
    description?: string;
    quantity?: number;
    unit?: string;
    unitPriceZar?: number;
    kind?: LineKind;
    wastePct?: number;
  } = {};
  if ("description" in obj) {
    const d = asString(obj.description, 300);
    if (!d) return null;
    patch.description = d;
  }
  if ("quantity" in obj) {
    const q = asNonNegativeNumber(obj.quantity);
    if (q === null) return null;
    patch.quantity = q;
  }
  if ("unit" in obj) {
    const u = asString(obj.unit, 40);
    if (!u) return null;
    patch.unit = u;
  }
  if ("unitPriceZar" in obj) {
    const p = asNonNegativeNumber(obj.unitPriceZar);
    if (p === null) return null;
    patch.unitPriceZar = p;
  }
  if ("kind" in obj) {
    const k = asLineKind(obj.kind);
    if (!k) return null;
    patch.kind = k;
  }
  if ("wastePct" in obj) {
    const w = asNonNegativeNumber(obj.wastePct);
    if (w === null || w > 100) return null;
    patch.wastePct = w;
  }
  return patch;
}
