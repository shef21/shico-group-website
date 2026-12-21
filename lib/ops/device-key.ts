import { createHash, timingSafeEqual } from "crypto";
import { MIN_DEVICE_API_KEY_LENGTH } from "./constants";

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
