import { SAFETY_FILE_PDF_FILENAME } from "@/lib/ops/constants";
import { requireOpsStaff, rejectSpoofedAuthFields } from "@/lib/ops/auth";
import { insertTeamAlert } from "@/lib/ops/alerts";
import { getOpsDb } from "@/lib/ops/db";
import { documentStorageKey } from "@/lib/ops/document-upload";
import { attachmentDisposition, jsonError, jsonOk, isSameOrigin } from "@/lib/ops/http";
import { buildSafetyFilePdf, isPdfBytes } from "@/lib/ops/safety-file-pdf";
import { asObject, asUuid } from "@/lib/ops/validate";
import type { OpsJobEntry, OpsVoiceNote } from "@/lib/ops/types";

export const runtime = "nodejs";
export const maxDuration = 60;

type Ctx = { params: { jobId: string } };

export async function POST(request: Request, { params }: Ctx) {
  const auth = await requireOpsStaff();
  if (!auth.ok) return jsonError(auth.status, auth.message);
  if (!isSameOrigin(request)) return jsonError(403, "Invalid request origin.");

  const jobId = asUuid(params.jobId);
  if (!jobId) return jsonError(400, "Invalid job id.");

  if (request.headers.get("content-type")?.includes("application/json")) {
    let raw: unknown = {};
    try {
      raw = await request.json();
    } catch {
      raw = {};
    }
    const body = asObject(raw) ?? {};
    const spoof = rejectSpoofedAuthFields(body, auth.context);
    if (spoof) return jsonError(spoof.status, spoof.message);
  }

  const db = await getOpsDb(auth.context);
  const { data: job } = await db
    .from("ops_jobs")
    .select("*")
    .eq("id", jobId)
    .eq("company_id", auth.context.companyId)
    .maybeSingle();
  if (!job) return jsonError(404, "Job not found.");

  const [entriesRes, notesRes] = await Promise.all([
    db
      .from("ops_job_entries")
      .select("*")
      .eq("job_id", jobId)
      .eq("company_id", auth.context.companyId),
    db
      .from("ops_voice_notes")
      .select("*")
      .eq("job_id", jobId)
      .eq("company_id", auth.context.companyId),
  ]);

  const entries = (entriesRes.data ?? []) as OpsJobEntry[];
  const notes = (notesRes.data ?? []) as OpsVoiceNote[];
  const safetyNotes = entries
    .filter((e) => e.category === "safety_file" || e.category === "team_alerts")
    .map((e) => e.content);
  const scopeText = [
    job.title,
    ...entries.map((e) => `${e.title} ${e.content}`),
    ...notes.map((n) => n.transcript ?? ""),
  ].join(" ");

  const pdfBytes = await buildSafetyFilePdf({
    title: job.title,
    clientName: job.client_name,
    suburbOrSite: job.suburb_or_site,
    scopeText,
    safetyNotes,
    emergencyNotes: [],
  });
  if (!isPdfBytes(pdfBytes)) return jsonError(500, "PDF generator returned invalid bytes.");

  const fileId = crypto.randomUUID();
  const storagePath = documentStorageKey(auth.context.companyId, jobId, fileId, "pdf");
  if (!storagePath) return jsonError(400, "Could not build a safe storage path.");

  const upload = await db.storage.from("ops-documents").upload(storagePath, pdfBytes, {
    contentType: "application/pdf",
    upsert: false,
  });
  if (upload.error) return jsonError(500, "Could not store the safety file PDF.");

  const bullets = [
    `Site Safety File Pack for ${job.title} at ${job.suburb_or_site}.`,
    "OHS Act 85 of 1993 and Construction Regulations 2014.",
    "Review HIRA and appointments before work starts.",
  ];

  const [docInsert, quoteInsert] = await Promise.all([
    db
      .from("ops_documents")
      .insert({
        id: fileId,
        company_id: auth.context.companyId,
        job_id: jobId,
        original_filename: SAFETY_FILE_PDF_FILENAME,
        storage_path: storagePath,
        mime_type: "application/pdf",
        byte_size: pdfBytes.length,
        extracted_text: null,
        extracted_summary: "SA OHS Act / Construction Regulations site safety file pack.",
        parsed_boq: [],
        status: "generated",
        created_by: auth.context.userId,
      })
      .select()
      .single(),
    db
      .from("ops_quotes_and_docs")
      .insert({
        company_id: auth.context.companyId,
        job_id: jobId,
        doc_type: "safety_file",
        status: "draft",
        line_items: [],
        materials_zar: 0,
        labour_zar: 0,
        markup_pct: 0,
        vat_zar: 0,
        total_zar: 0,
        summary_bullets: bullets,
        voice_summary_text: `Safety file PDF ready for ${job.title}. Review HIRA and sign appointments before site start.`,
      })
      .select()
      .single(),
  ]);

  if (docInsert.error || !docInsert.data) {
    return jsonError(500, "Could not save the safety file document.");
  }

  await insertTeamAlert(db, {
    companyId: auth.context.companyId,
    jobId,
    message: `Safety file PDF ready for review: ${job.title}.`,
    severity: "info",
    source: "safety_file",
  });

  return jsonOk(
    {
      document: docInsert.data,
      record: quoteInsert.data ?? null,
      downloadPath: `/api/ops/jobs/${jobId}/safety-file`,
    },
    201
  );
}

export async function GET(_request: Request, { params }: Ctx) {
  const auth = await requireOpsStaff();
  if (!auth.ok) return jsonError(auth.status, auth.message);

  const jobId = asUuid(params.jobId);
  if (!jobId) return jsonError(400, "Invalid job id.");

  const db = await getOpsDb(auth.context);
  const { data: doc } = await db
    .from("ops_documents")
    .select("*")
    .eq("job_id", jobId)
    .eq("company_id", auth.context.companyId)
    .eq("original_filename", SAFETY_FILE_PDF_FILENAME)
    .eq("mime_type", "application/pdf")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!doc) return jsonError(404, "Generate the safety file PDF first.");

  const downloaded = await db.storage.from("ops-documents").download(doc.storage_path);
  if (downloaded.error || !downloaded.data) {
    return jsonError(404, "Safety file PDF is not in storage.");
  }
  const bytes = await downloaded.data.arrayBuffer();
  return new Response(bytes, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": attachmentDisposition(doc.original_filename),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
