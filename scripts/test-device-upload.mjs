#!/usr/bin/env node
/**
 * ESP32 handheld smoke test.
 * Sends a silent WAV to POST /api/ops/device/voice-upload with header-only X-Ops-Device-Key.
 * Never puts the key on the query string.
 *
 * Usage:
 *   OPS_DEVICE_API_KEY=... OPS_BASE_URL=http://localhost:3001 node scripts/test-device-upload.mjs
 */

function fail(message) {
  console.error(message);
  process.exit(1);
}

const base = (process.env.OPS_BASE_URL || "http://localhost:3001").replace(/\/$/, "");
const key = process.env.OPS_DEVICE_API_KEY;
if (!key || key.length < 16) {
  fail("Set OPS_DEVICE_API_KEY (min 16 chars) in the environment. Do not pass it on the URL.");
}

const endpoint = `${base}/api/ops/device/voice-upload`;
if (/[?&](key|api[_-]?key|token)=/i.test(endpoint) || endpoint.includes("?")) {
  fail("Refusing a base URL that already contains a query string. Device auth is header-only.");
}

function silentWav(seconds = 0.2) {
  const sampleRate = 8000;
  const samples = Math.max(1, Math.floor(sampleRate * seconds));
  const dataSize = samples * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(dataSize, 40);
  return buf;
}

const wav = silentWav();
const form = new FormData();
form.append("audio", new Blob([wav], { type: "audio/wav" }), "handheld.wav");

const response = await fetch(endpoint, {
  method: "POST",
  headers: { "X-Ops-Device-Key": key },
  body: form,
});

const text = await response.text();
let parsed;
try {
  parsed = JSON.parse(text);
} catch {
  parsed = { raw: text.slice(0, 400) };
}

if (!response.ok) {
  console.error("Upload failed.", response.status, parsed);
  process.exit(1);
}

console.log("Device upload OK.", {
  status: response.status,
  id: parsed.id,
  routing_status: parsed.routing_status,
  audio_stored: parsed.audio_stored,
});
