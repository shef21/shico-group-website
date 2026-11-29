'use server'

import { requireStaffAal2 } from '@/lib/portal/auth'
import { classifyMethodologyBytes, extractMethodologyText } from '@/lib/portal/extract-methodology'
import {
  ingestMethodologySchema,
  jobIdSchema,
} from '@/lib/portal/job-input'
import {
  assertMethodologySize,
  isMethodologyObjectPath,
  METHODOLOGY_BUCKET,
  sanitizeMethodologyFilename,
  SIGNED_URL_SECONDS,
} from '@/lib/portal/methodology-file'
import { parseMethodology } from '@/lib/portal/parse-methodology'
import { createClient } from '@/lib/supabase/server'

type ActionFail = { ok: false }
type IngestOk = {
  ok: true
  notice: string
  stages: Awaited<ReturnType<typeof parseMethodology>>['stages']
}
type SignedUrlOk = { ok: true; url: string }

export async function ingestMethodology(input: unknown): Promise<IngestOk | ActionFail> {
  await requireStaffAal2()

  const parsed = ingestMethodologySchema.safeParse(input)

  if (!parsed.success) {
    return { ok: false }
  }

  const jobId = parsed.data.job_id
  const path = parsed.data.path
  const filename = sanitizeMethodologyFilename(parsed.data.filename)

  if (!isMethodologyObjectPath(jobId, path)) {
    return { ok: false }
  }

  const supabase = createClient()
  const { data: job, error: jobError } = await supabase
    .from('jobs')
    .select('id, methodology_path')
    .eq('id', jobId)
    .maybeSingle()

  if (jobError || !job) {
    return { ok: false }
  }

  const previousPath = (job as { methodology_path?: string | null }).methodology_path
  const downloaded = await supabase.storage.from(METHODOLOGY_BUCKET).download(path)

  if (downloaded.error || !downloaded.data) {
    return { ok: false }
  }

  const bytes = new Uint8Array(await downloaded.data.arrayBuffer())

  try {
    assertMethodologySize(bytes.byteLength)
    const kind = classifyMethodologyBytes(bytes)
    const expectedKind = path.toLowerCase().endsWith('.docx') ? 'docx' : 'pdf'

    if (kind !== expectedKind) {
      throw new Error('methodology file rejected')
    }

    const text = await extractMethodologyText(bytes, kind)
    const parsedStages = await parseMethodology(text)

    const { error: updateError } = await supabase
      .from('jobs')
      .update({
        methodology_path: path,
        methodology_filename: filename,
      })
      .eq('id', jobId)

    if (updateError) {
      throw new Error('methodology file rejected')
    }

    if (typeof previousPath === 'string' && previousPath.length > 0 && previousPath !== path) {
      const removed = await supabase.storage.from(METHODOLOGY_BUCKET).remove([previousPath])

      if (removed.error) {
        console.error('methodology file removal failed', jobId)
      }
    }

    return {
      ok: true,
      notice: parsedStages.notice,
      stages: parsedStages.stages,
    }
  } catch {
    const removed = await supabase.storage.from(METHODOLOGY_BUCKET).remove([path])

    if (removed.error) {
      console.error('methodology file removal failed', jobId)
    }

    return { ok: false }
  }
}

export async function createMethodologySignedUrl(
  jobId: string,
): Promise<SignedUrlOk | ActionFail> {
  await requireStaffAal2()

  const parsedId = jobIdSchema.safeParse(jobId)

  if (!parsedId.success) {
    return { ok: false }
  }

  const supabase = createClient()
  const { data: job, error } = await supabase
    .from('jobs')
    .select('id, methodology_path')
    .eq('id', parsedId.data)
    .maybeSingle()

  if (error || !job) {
    return { ok: false }
  }

  const path = (job as { methodology_path?: string | null }).methodology_path

  if (typeof path !== 'string' || path.length === 0 || !isMethodologyObjectPath(parsedId.data, path)) {
    return { ok: false }
  }

  const signed = await supabase.storage
    .from(METHODOLOGY_BUCKET)
    .createSignedUrl(path, SIGNED_URL_SECONDS)

  if (signed.error || !signed.data?.signedUrl) {
    return { ok: false }
  }

  return { ok: true, url: signed.data.signedUrl }
}
