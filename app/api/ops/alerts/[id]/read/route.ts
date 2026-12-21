import { requireOpsStaff, rejectSpoofedAuthFields } from "@/lib/ops/auth";
import { getOpsDb } from "@/lib/ops/db";
import { jsonError, jsonOk, isSameOrigin } from "@/lib/ops/http";
import { asObject, asUuid } from "@/lib/ops/validate";

type Ctx = { params: { id: string } };

export async function POST(request: Request, { params }: Ctx) {
  const auth = await requireOpsStaff();
  if (!auth.ok) return jsonError(auth.status, auth.message);
  if (!isSameOrigin(request)) return jsonError(403, "Invalid request origin.");

  const alertId = asUuid(params.id);
  if (!alertId) return jsonError(400, "Invalid alert id.");

  let body: Record<string, unknown> | null = {};
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      body = asObject(await request.json()) ?? {};
    } catch {
      return jsonError(400, "Invalid JSON.");
    }
  }

  const spoof = rejectSpoofedAuthFields(body, auth.context);
  if (spoof) return jsonError(spoof.status, spoof.message);

  const db = await getOpsDb(auth.context);
  const { error } = await db
    .from("ops_team_alerts")
    .update({ is_read: true })
    .eq("id", alertId)
    .eq("company_id", auth.context.companyId);
  if (error) return jsonError(500, "Could not mark alert read.");
  return jsonOk({ ok: true });
}
