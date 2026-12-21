import { requireOpsStaff, rejectSpoofedAuthFields } from "@/lib/ops/auth";
import { getOpsDb } from "@/lib/ops/db";
import { extractAndMaybeQuote } from "@/lib/ops/document-pipeline";
import { assertDocumentUpload, documentStorageKey } from "@/lib/ops/document-upload";
import { jsonError, jsonOk, isSameOrigin } from "@/lib/ops/http";
import { asObject, asUuid } from "@/lib/ops/validate";

export const runtime = "nodejs";
export const maxDuration = 60;

type Ctx = { params: { jobId: string } };

export async function GET(_request: Request, { params }: Ctx) {
  const auth = await requireOpsStaff();
  if (!auth.ok) return jsonError(auth.status, auth.message);
  const jobId = asUuid(params.jobId);
  if (!jobId) return jsonError(400, "Invalid job id.");

  const db = await getOpsDb(auth.context);
  const { data: job } = await db
    .from("ops_jobs")
    .select("id")
    .eq("id", jobId)
    .eq("company_id", auth.context.companyId)
    .maybeSingle();
  if (!job) return jsonError(404, "Job not found.");

  const { data, error } = await db
    .from("ops_documents")
    .select(
      "id, original_filename, mime_type, byte_size, extracted_summary, status, created_at, parsed_boq"
    )
    .eq("job_id", jobId)
    .eq("company_id", auth.context.companyId)
    .order("created_at", { ascending: false });
  if (error) return jsonError(500, "Could not load documents.");
  return jsonOk({ documents: data ?? [] });
}

export async function POST(request: Request, { params }: Ctx) {
  const auth = await requireOpsStaff();
  if (!auth.ok) return jsonError(auth.status, auth.message);
  if (!isSameOrigin(request)) return jsonError(403, "Invalid request origin.");

  const jobId = asUuid(params.jobId);
  if (!jobId) return jsonError(400, "Invalid job id.");

  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    return extractExisting(request, jobId);
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonError(400, "Expected multipart form data with a document file.");
  }

  const spoof = rejectSpoofedAuthFields(
    {
      company_id: form.get("company_id"),
      role: form.get("role"),
    } as Record<string, unknown>,
    auth.context
  );
  if (spoof) return jsonError(spoof.status, spoof.message);

  const suppliedJob = form.get("job_id");
  if (suppliedJob != null && String(suppliedJob) !== "" && String(suppliedJob) !== jobId) {
    return jsonError(403, "job_id cannot be supplied by the client.");
  }

  const file = form.get("file") ?? form.get("document");
  if (!(file instanceof File)) {
    return jsonError(400, "Upload field `file` is required.");
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const check = assertDocumentUpload({
    size: file.size,
    type: file.type,
    name: file.name,
    bytes,
  });
  if (!check.ok) return jsonError(400, check.error);

  const fileId = crypto.randomUUID();
  const storagePath = documentStorageKey(auth.context.companyId, jobId, fileId, check.ext);
  if (!storagePath) return jsonError(400, "Could not build a safe storage path.");

  const db = await getOpsDb(auth.context);
  const { data: job } = await db
    .from("ops_jobs")
    .select("id")
    .eq("id", jobId)
    .eq("company_id", auth.context.companyId)
    .maybeSingle();
  if (!job) return jsonError(404, "Job not found.");

  const upload = await db.storage.from("ops-documents").upload(storagePath, bytes, {
    contentType: check.mime,
    upsert: false,
  });
  if (upload.error) return jsonError(500, "Could not store the document.");

  const { data: document, error: insertError } = await db
    .from("ops_documents")
    .insert({
      id: fileId,
      company_id: auth.context.companyId,
      job_id: jobId,
      original_filename: check.originalFilename,
      storage_path: storagePath,
      mime_type: check.mime,
      byte_size: bytes.length,
      status: "extracting",
      created_by: auth.context.userId,
    })
    .select()
    .single();
  if (insertError || !document) return jsonError(500, "Could not save the document record.");

  const result = await extractAndMaybeQuote({
    db,
    companyId: auth.context.companyId,
    jobId,
    documentId: fileId,
    kind: check.kind,
    bytes,
    markupPct: 0,
  });

  return jsonOk(
    {
      document: result.document,
      quote: result.quote,
      openai: result.openai,
    },
    201
  );
}

async function extractExisting(request: Request, jobId: string) {
  const auth = await requireOpsStaff();
  if (!auth.ok) return jsonError(auth.status, auth.message);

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

  const docId = asUuid(body.doc_id);
  if (!docId) return jsonError(400, "doc_id is required.");

  const db = await getOpsDb(auth.context);
  const { data: doc } = await db
    .from("ops_documents")
    .select("*")
    .eq("id", docId)
    .eq("job_id", jobId)
    .eq("company_id", auth.context.companyId)
    .maybeSingle();
  if (!doc) return jsonError(404, "Document not found.");

  const downloaded = await db.storage.from("ops-documents").download(doc.storage_path);
  if (downloaded.error || !downloaded.data) {
    return jsonError(500, "Could not read the stored file.");
  }
  const bytes = new Uint8Array(await downloaded.data.arrayBuffer());
  const kindCheck = assertDocumentUpload({
    size: bytes.length,
    type: doc.mime_type,
    name: doc.original_filename,
    bytes,
  });
  if (!kindCheck.ok) return jsonError(400, kindCheck.error);

  const result = await extractAndMaybeQuote({
    db,
    companyId: auth.context.companyId,
    jobId,
    documentId: docId,
    kind: kindCheck.kind,
    bytes,
    markupPct: 0,
  });
  return jsonOk({ document: result.document, quote: result.quote, openai: result.openai });
}
