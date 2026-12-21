import { createHash, timingSafeEqual } from "crypto";
import { DEVICE_API_KEY_HEADERS, MIN_DEVICE_API_KEY_LENGTH } from "./constants";

/**
 * Timing-safe device key check.
 * Hashes both sides so length differences cannot leak via early return in timingSafeEqual.
 */
export function verifyDeviceApiKey(
  provided: string | null | undefined,
  expected: string | null | undefined
): boolean {
  if (!expected || expected.length < MIN_DEVICE_API_KEY_LENGTH) return false;
  if (!provided) return false;

  const providedHash = createHash("sha256").update(provided, "utf8").digest();
  const expectedHash = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(providedHash, expectedHash);
}

export function readDeviceApiKeyHeader(
  headerValue: string | null | undefined
): string | null {
  if (!headerValue) return null;
  const trimmed = headerValue.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Header-only. Never read query strings or cookies for the device key.
 * Accepts X-Ops-Device-Key (preferred) and x-device-api-key (Phase 1).
 */
export function readDeviceApiKeyFromHeaders(headers: Headers): string | null {
  for (const name of DEVICE_API_KEY_HEADERS) {
    const value = readDeviceApiKeyHeader(headers.get(name));
    if (value) return value;
  }
  return null;
}
