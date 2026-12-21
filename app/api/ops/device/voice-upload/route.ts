import { requireOpsRequest } from "@/lib/ops/auth";
import { jsonError } from "@/lib/ops/http";
import { POST as ingestVoice } from "@/app/api/ops/voice/route";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * ESP32 handheld contract: POST audio with header-only X-Ops-Device-Key.
 * Never accepts the key on the query string.
 */
export async function POST(request: Request) {
  const url = new URL(request.url);
  if (url.searchParams.has("key") || url.searchParams.has("api_key") || url.searchParams.has("token")) {
    return jsonError(400, "Device API key must be sent as X-Ops-Device-Key, never on the query string.");
  }
  const auth = await requireOpsRequest(request, { allowDeviceKey: true });
  if (!auth.ok) return jsonError(auth.status, auth.message);
  return ingestVoice(request);
}

export async function GET() {
  return jsonError(405, "Use POST to upload audio.");
}
