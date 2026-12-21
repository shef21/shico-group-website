import { requireOpsStaff, rejectSpoofedAuthFields } from "@/lib/ops/auth";
import { getOpsDb } from "@/lib/ops/db";
import { jsonError, jsonOk, isSameOrigin } from "@/lib/ops/http";
import { buildAlertInsert } from "@/lib/ops/alert-scope";
import { asObject, asUuid } from "@/lib/ops/validate";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const auth = await requireOpsStaff();
  if (!auth.ok) return jsonError(auth.status, auth.message);

  const url = new URL(request.url);
  const unreadOnly = url.searchParams.get("unread") === "1";
  const jobId = asUuid(url.searchParams.get("job_id"));

  const db = await getOpsDb(auth.context);
  let query = db
    .from("ops_team_alerts")
    .select("*")
    .eq("company_id", auth.context.companyId)
    .order("created_at", { ascending: false })
    .limit(40);
  if (unreadOnly) query = query.eq("is_read", false);
  if (jobId) query = query.eq("job_id", jobId);

  const { data, error } = await query;
  if (error) return jsonError(500, "Could not load alerts.");
  return jsonOk({ alerts: data ?? [] });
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

  const built = buildAlertInsert(auth.context.companyId, body, "manual");
  if (!built.ok) return jsonError(400, built.error);

  if (built.row.job_id) {
    const dbCheck = await getOpsDb(auth.context);
    const { data: job } = await dbCheck
      .from("ops_jobs")
      .select("id")
      .eq("id", built.row.job_id)
      .eq("company_id", auth.context.companyId)
      .maybeSingle();
    if (!job) return jsonError(404, "Job not found.");
  }

  const db = await getOpsDb(auth.context);
  const { data, error } = await db
    .from("ops_team_alerts")
    .insert(built.row)
    .select()
    .single();
  if (error || !data) return jsonError(500, "Could not create alert.");
  return jsonOk({ alert: data }, 201);
}
