import { insertTeamAlert } from "@/lib/ops/alerts";
import { requireOpsRequest, rejectSpoofedAuthFields } from "@/lib/ops/auth";
import { splitTranscriptIntoTabs } from "@/lib/ops/categorize";
import { getOpsDb } from "@/lib/ops/db";
import { jsonError, jsonOk } from "@/lib/ops/http";
import { transcribeAudio } from "@/lib/ops/openai";
import { routeVoiceNote } from "@/lib/ops/routing";
import { assertAudioUpload, parseVoiceSource } from "@/lib/ops/validate";
import type { OpsJob } from "@/lib/ops/types";

export const runtime = "nodejs";
export const maxDuration = 60;

function extensionForMime(mime: string): string {
  if (mime.includes("wav")) return "wav";
  if (mime.includes("mpeg") || mime === "audio/mp3") return "mp3";
  if (mime.includes("mp4") || mime === "audio/m4a") return "m4a";
  if (mime.includes("ogg")) return "ogg";
  if (mime.includes("aac")) return "aac";
  return "webm";
}

export async function POST(request: Request) {
  const auth = await requireOpsRequest(request, { allowDeviceKey: true });
  if (!auth.ok) return jsonError(auth.status, auth.message);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonError(400, "Expected multipart form data with an audio file.");
  }

  const spoof = rejectSpoofedAuthFields(
    {
      company_id: form.get("company_id"),
      role: form.get("role"),
    } as Record<string, unknown>,
    auth.context
  );
  if (spoof) return jsonError(spoof.status, spoof.message);

  const file = form.get("audio") ?? form.get("file");
  if (!(file instanceof File)) {
    return jsonError(400, "Upload field `audio` (or `file`) is required.");
  }

  const audioCheck = assertAudioUpload(file);
  if (!audioCheck.ok) return jsonError(400, audioCheck.error);

  const source = parseVoiceSource(
    auth.context.source === "device" ? "handheld" : form.get("source")
  );
  const bytes = Buffer.from(await file.arrayBuffer());

  let db;
  try {
    db = await getOpsDb(auth.context);
  } catch {
    return jsonError(
      503,
      auth.context.source === "device"
        ? "Set SUPABASE_SERVICE_ROLE_KEY for handheld uploads."
        : "Supabase is not configured."
    );
  }

  const voiceNoteId = crypto.randomUUID();
  const objectPath = `${auth.context.companyId}/${voiceNoteId}.${extensionForMime(audioCheck.mime)}`;

  let audioUrl: string | null = null;
  const upload = await db.storage.from("ops-voice-notes").upload(objectPath, bytes, {
    contentType: audioCheck.mime,
    upsert: false,
  });
  if (!upload.error) {
    audioUrl = objectPath;
  }

  const transcription = await transcribeAudio({
    bytes,
    filename: file.name || `note.${extensionForMime(audioCheck.mime)}`,
    mime: audioCheck.mime,
  });

  const transcript = transcription.ok ? transcription.text : null;

  const { data: jobs } = await db
    .from("ops_jobs")
    .select("id, company_id, title, client_name, suburb_or_site, aliases, status, created_at")
    .eq("company_id", auth.context.companyId)
    .eq("status", "active");

  const route = routeVoiceNote((jobs ?? []) as OpsJob[], transcript ?? "");

  const { data: note, error: insertError } = await db
    .from("ops_voice_notes")
    .insert({
      id: voiceNoteId,
      company_id: auth.context.companyId,
      job_id: route.status === "auto_filed" ? route.job.id : null,
      source,
      audio_url: audioUrl,
      transcript,
      routing_confidence: route.confidence,
      routing_status: route.status,
    })
    .select()
    .single();

  if (insertError || !note) {
    return jsonError(500, "Could not save the voice note.");
  }

  const split = transcript ? splitTranscriptIntoTabs(transcript) : { entries: [], alert: null };

  if (route.status === "auto_filed" && transcript && split.entries.length > 0) {
    await db.from("ops_job_entries").insert(
      split.entries.map((entry) => ({
        company_id: auth.context.companyId,
        job_id: route.job.id,
        voice_note_id: voiceNoteId,
        category: entry.category,
        title: entry.title,
        content: entry.content,
        metadata: {},
      }))
    );
  }

  if (split.alert) {
    await insertTeamAlert(db, {
      companyId: auth.context.companyId,
      jobId: note.job_id,
      voiceNoteId,
      message: split.alert.message,
      severity: split.alert.severity,
      source: "voice",
    });
  }

  return jsonOk({
    id: note.id,
    routing_status: note.routing_status,
    routing_confidence: note.routing_confidence,
    job_id: note.job_id,
    transcript: note.transcript,
    openai: transcription.ok
      ? { configured: true }
      : { configured: false, message: transcription.message },
    audio_stored: Boolean(audioUrl),
  });
}

export async function GET() {
  return jsonError(405, "Use POST to upload audio.");
}
