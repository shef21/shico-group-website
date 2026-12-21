import { requireOpsStaff } from "@/lib/ops/auth";
import { getOpsDb } from "@/lib/ops/db";
import { parseStoragePath } from "@/lib/ops/document-upload";
import { attachmentDisposition, jsonError } from "@/lib/ops/http";
import { asUuid } from "@/lib/ops/validate";

export const runtime = "nodejs";

type Ctx = { params: { jobId: string; docId: string } };

export async function GET(_request: Request, { params }: Ctx) {
  const auth = await requireOpsStaff();
  if (!auth.ok) return jsonError(auth.status, auth.message);

  const jobId = asUuid(params.jobId);
  const docId = asUuid(params.docId);
  if (!jobId || !docId) return jsonError(400, "Invalid id.");

  const db = await getOpsDb(auth.context);
  const { data: doc } = await db
    .from("ops_documents")
    .select("id, original_filename, mime_type, storage_path, company_id, job_id")
    .eq("id", docId)
    .eq("job_id", jobId)
    .eq("company_id", auth.context.companyId)
    .maybeSingle();
  if (!doc) return jsonError(404, "Document not found.");

  const parsed = parseStoragePath(doc.storage_path);
  if (!parsed || parsed.companyId !== auth.context.companyId || parsed.jobId !== jobId) {
    return jsonError(400, "Invalid storage path.");
  }

  const downloaded = await db.storage.from("ops-documents").download(doc.storage_path);
  if (downloaded.error || !downloaded.data) {
    return jsonError(404, "File is not in storage.");
  }

  const bytes = await downloaded.data.arrayBuffer();
  return new Response(bytes, {
    status: 200,
    headers: {
      "Content-Type": doc.mime_type,
      "Content-Disposition": attachmentDisposition(doc.original_filename),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
