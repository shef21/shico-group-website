import assert from "node:assert/strict";
import { test } from "node:test";
import { readDeviceApiKeyHeader, verifyDeviceApiKey } from "./device-key";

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
