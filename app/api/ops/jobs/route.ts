import { requireOpsStaff, rejectSpoofedAuthFields } from "@/lib/ops/auth";
import { getOpsDb } from "@/lib/ops/db";
import { jsonError, jsonOk, isSameOrigin } from "@/lib/ops/http";
import { asObject, asString, asStringArray } from "@/lib/ops/validate";

export async function GET() {
  const auth = await requireOpsStaff();
  if (!auth.ok) return jsonError(auth.status, auth.message);
  const db = await getOpsDb(auth.context);
  const { data, error } = await db
    .from("ops_jobs")
    .select("*")
    .eq("company_id", auth.context.companyId)
    .order("created_at", { ascending: false });
  if (error) return jsonError(500, "Could not load jobs.");
  return jsonOk({ jobs: data ?? [] });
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

  const title = asString(body.title, 200);
  const clientName = asString(body.client_name, 200);
  const suburb = asString(body.suburb_or_site, 200);
  if (!title || !clientName || !suburb) {
    return jsonError(400, "title, client_name, and suburb_or_site are required.");
  }
  const aliases = body.aliases === undefined ? [] : asStringArray(body.aliases, 20, 80);
  if (!aliases) return jsonError(400, "aliases must be a short list of strings.");

  const db = await getOpsDb(auth.context);
  const { data, error } = await db
    .from("ops_jobs")
    .insert({
      company_id: auth.context.companyId,
      title,
      client_name: clientName,
      suburb_or_site: suburb,
      aliases,
      status: "active",
    })
    .select()
    .single();

  if (error || !data) return jsonError(500, "Could not create job.");
  return jsonOk({ job: data }, 201);
}
