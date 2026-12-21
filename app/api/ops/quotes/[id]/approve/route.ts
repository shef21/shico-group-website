import { requireOpsStaff, rejectSpoofedAuthFields } from "@/lib/ops/auth";
import { getOpsDb } from "@/lib/ops/db";
import { jsonError, jsonOk, isSameOrigin } from "@/lib/ops/http";
import { asObject, asUuid } from "@/lib/ops/validate";

type Ctx = { params: { id: string } };

export async function POST(request: Request, { params }: Ctx) {
  const auth = await requireOpsStaff();
  if (!auth.ok) return jsonError(auth.status, auth.message);
  if (!isSameOrigin(request)) return jsonError(403, "Invalid request origin.");

  const quoteId = asUuid(params.id);
  if (!quoteId) return jsonError(400, "Invalid quote id.");

  let body: Record<string, unknown> | null = {};
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      const raw = await request.json();
      body = asObject(raw) ?? {};
    } catch {
      return jsonError(400, "Invalid JSON.");
    }
  }

  const spoof = rejectSpoofedAuthFields(body, auth.context);
  if (spoof) return jsonError(spoof.status, spoof.message);

  const db = await getOpsDb(auth.context);
  const { data: quote } = await db
    .from("ops_quotes_and_docs")
    .select("id, status")
    .eq("id", quoteId)
    .eq("company_id", auth.context.companyId)
    .maybeSingle();
  if (!quote) return jsonError(404, "Quote not found.");
  if (quote.status === "approved") {
    return jsonError(409, "Quote is already approved.");
  }

  const { data: updated, error } = await db
    .from("ops_quotes_and_docs")
    .update({
      status: "approved",
      approved_by: auth.context.userId,
      approved_at: new Date().toISOString(),
    })
    .eq("id", quoteId)
    .eq("company_id", auth.context.companyId)
    .select()
    .single();

  if (error || !updated) return jsonError(500, "Could not approve quote.");
  return jsonOk({ quote: updated });
}
