import { requireOpsStaff, rejectSpoofedAuthFields } from "@/lib/ops/auth";
import { getOpsDb } from "@/lib/ops/db";
import { jsonError, jsonOk, isSameOrigin } from "@/lib/ops/http";
import {
  asNonNegativeNumber,
  asObject,
  asString,
  asUuid,
  isRateCardCategory,
} from "@/lib/ops/validate";

export async function GET() {
  const auth = await requireOpsStaff();
  if (!auth.ok) return jsonError(auth.status, auth.message);
  const db = await getOpsDb(auth.context);
  const { data, error } = await db
    .from("ops_rate_card_items")
    .select("*")
    .eq("company_id", auth.context.companyId)
    .order("item_name");
  if (error) return jsonError(500, "Could not load rate card.");
  return jsonOk({ items: data ?? [] });
}

export async function POST(request: Request) {
  const auth = await requireOpsStaff();
  if (!auth.ok) return jsonError(auth.status, auth.message);
  if (!isSameOrigin(request)) return jsonError(403, "Invalid request origin.");

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return jsonError(400, "Invalid JSON.");
  }
  const body = asObject(raw);
  if (!body) return jsonError(400, "Invalid JSON.");

  const spoof = rejectSpoofedAuthFields(body, auth.context);
  if (spoof) return jsonError(spoof.status, spoof.message);

  const itemName = asString(body.item_name, 200);
  const unit = asString(body.unit, 40);
  const unitPrice = asNonNegativeNumber(body.unit_price_zar);
  const category = isRateCardCategory(body.category) ? body.category : "material";
  const coverage =
    body.coverage_per_unit === undefined || body.coverage_per_unit === null
      ? null
      : asNonNegativeNumber(body.coverage_per_unit);

  if (!itemName || !unit || unitPrice === null) {
    return jsonError(400, "item_name, unit, and unit_price_zar are required.");
  }
  if (body.coverage_per_unit !== undefined && body.coverage_per_unit !== null && coverage === null) {
    return jsonError(400, "coverage_per_unit must be a positive number.");
  }

  const db = await getOpsDb(auth.context);
  const { data, error } = await db
    .from("ops_rate_card_items")
    .upsert(
      {
        company_id: auth.context.companyId,
        item_name: itemName,
        category,
        unit,
        unit_price_zar: unitPrice,
        coverage_per_unit: coverage,
        supplier_source: asString(body.supplier_source, 200),
        source_url: asString(body.source_url, 500),
        last_checked_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "company_id,item_name,unit" }
    )
    .select()
    .single();

  if (error || !data) return jsonError(500, "Could not save rate card item.");
  return jsonOk({ item: data }, 201);
}

export async function DELETE(request: Request) {
  const auth = await requireOpsStaff();
  if (!auth.ok) return jsonError(auth.status, auth.message);
  if (!isSameOrigin(request)) return jsonError(403, "Invalid request origin.");

  const url = new URL(request.url);
  const id = asUuid(url.searchParams.get("id"));
  if (!id) return jsonError(400, "id is required.");

  const db = await getOpsDb(auth.context);
  const { error } = await db
    .from("ops_rate_card_items")
    .delete()
    .eq("id", id)
    .eq("company_id", auth.context.companyId);
  if (error) return jsonError(500, "Could not delete rate card item.");
  return jsonOk({ ok: true });
}
