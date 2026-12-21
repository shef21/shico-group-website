import { requireOpsStaff, rejectSpoofedAuthFields } from "@/lib/ops/auth";
import { splitTranscriptIntoTabs } from "@/lib/ops/categorize";
import { getOpsDb } from "@/lib/ops/db";
import { jsonError, jsonOk, isSameOrigin } from "@/lib/ops/http";
import { asObject, asUuid } from "@/lib/ops/validate";

type Ctx = { params: { id: string } };

export async function POST(request: Request, { params }: Ctx) {
  const auth = await requireOpsStaff();
  if (!auth.ok) return jsonError(auth.status, auth.message);
  if (!isSameOrigin(request)) return jsonError(403, "Invalid request origin.");

  const voiceNoteId = asUuid(params.id);
  if (!voiceNoteId) return jsonError(400, "Invalid voice note id.");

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

  const jobId = asUuid(body.job_id);
  if (!jobId) return jsonError(400, "job_id is required.");

  const db = await getOpsDb(auth.context);

  const { data: job } = await db
    .from("ops_jobs")
    .select("id")
    .eq("id", jobId)
    .eq("company_id", auth.context.companyId)
    .maybeSingle();
  if (!job) return jsonError(404, "Job not found.");

  const { data: note } = await db
    .from("ops_voice_notes")
    .select("*")
    .eq("id", voiceNoteId)
    .eq("company_id", auth.context.companyId)
    .maybeSingle();
  if (!note) return jsonError(404, "Voice note not found.");

  const { error } = await db
    .from("ops_voice_notes")
    .update({ job_id: jobId, routing_status: "assigned" })
    .eq("id", voiceNoteId)
    .eq("company_id", auth.context.companyId);

  if (error) return jsonError(500, "Could not assign voice note.");

  if (note.transcript) {
    const split = splitTranscriptIntoTabs(note.transcript);
    if (split.entries.length > 0) {
      await db.from("ops_job_entries").insert(
        split.entries.map((entry) => ({
          company_id: auth.context.companyId,
          job_id: jobId,
          voice_note_id: voiceNoteId,
          category: entry.category,
          title: entry.title,
          content: entry.content,
          metadata: {},
        }))
      );
    }
    if (split.alert) {
      await db.from("ops_team_alerts").insert({
        company_id: auth.context.companyId,
        job_id: jobId,
        voice_note_id: voiceNoteId,
        message: split.alert.message,
        severity: split.alert.severity,
      });
    }
  }

  return jsonOk({ ok: true, job_id: jobId, routing_status: "assigned" });
}
