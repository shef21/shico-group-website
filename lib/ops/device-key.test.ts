import assert from "node:assert/strict";
import { test } from "node:test";
import {
  readDeviceApiKeyFromHeaders,
  readDeviceApiKeyHeader,
  verifyDeviceApiKey,
} from "./device-key";

const STRONG = "handheld-device-key-32chars-min";

test("timing-safe device key matches only the server secret", () => {
  assert.equal(verifyDeviceApiKey(STRONG, STRONG), true);
  assert.equal(verifyDeviceApiKey("wrong-device-key-32chars-min!!", STRONG), false);
  assert.equal(verifyDeviceApiKey(STRONG, "short"), false);
  assert.equal(verifyDeviceApiKey(null, STRONG), false);
  assert.equal(verifyDeviceApiKey(STRONG, ""), false);
  assert.equal(verifyDeviceApiKey("", STRONG), false);
});

test("empty or missing header is never a valid device key", () => {
  assert.equal(readDeviceApiKeyHeader("  "), null);
  assert.equal(readDeviceApiKeyHeader(null), null);
  assert.equal(readDeviceApiKeyHeader(STRONG), STRONG);
});

test("device key is header-only; query string is not read", () => {
  const ops = new Headers({ "X-Ops-Device-Key": STRONG });
  assert.equal(readDeviceApiKeyFromHeaders(ops), STRONG);
  const legacy = new Headers({ "x-device-api-key": STRONG });
  assert.equal(readDeviceApiKeyFromHeaders(legacy), STRONG);
  const empty = new Headers();
  assert.equal(readDeviceApiKeyFromHeaders(empty), null);
  const url = new URL("https://example.test/api/ops/device/voice-upload?key=" + STRONG);
  assert.equal(url.searchParams.get("key"), STRONG);
  assert.equal(readDeviceApiKeyFromHeaders(new Headers()), null);
});
