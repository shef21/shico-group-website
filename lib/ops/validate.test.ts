import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_VOICE_BYTES } from "./constants";
import { asObject, asUuid, assertAudioUpload, isAllowedAudioMime } from "./validate";

test("audio MIME allow-list rejects video and octet-stream", () => {
  assert.equal(isAllowedAudioMime("audio/webm;codecs=opus"), true);
  assert.equal(isAllowedAudioMime("audio/wav"), true);
  assert.equal(isAllowedAudioMime("video/webm"), false);
  assert.equal(isAllowedAudioMime("application/octet-stream"), false);
  assert.equal(isAllowedAudioMime(""), false);
});

test("audio upload enforces size and type", () => {
  const ok = assertAudioUpload({ size: 1024, type: "audio/webm" });
  assert.equal(ok.ok, true);
  const empty = assertAudioUpload({ size: 0, type: "audio/webm" });
  assert.equal(empty.ok, false);
  const huge = assertAudioUpload({ size: MAX_VOICE_BYTES + 1, type: "audio/webm" });
  assert.equal(huge.ok, false);
  const bad = assertAudioUpload({ size: 100, type: "image/jpeg" });
  assert.equal(bad.ok, false);
});

test("JSON objects cannot be arrays and UUIDs must be well-formed", () => {
  assert.equal(asObject([]), null);
  assert.ok(asObject({ job_id: "x" }));
  assert.equal(asUuid("not-a-uuid"), null);
  assert.equal(asUuid("8c1a0e2e-6b3f-4d9a-9c7e-1f2a3b4c5d6e"), "8c1a0e2e-6b3f-4d9a-9c7e-1f2a3b4c5d6e");
});
