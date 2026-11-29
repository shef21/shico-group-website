'use server'

import { requireStaffAal2 } from '@/lib/portal/auth'
import { createAdminClient } from '@/lib/supabase/admin'

const JOB_ID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function deleteJob(jobId: string) {
  await requireStaffAal2()

  if (!JOB_ID_RE.test(jobId)) {
    throw new Error('Could not delete job')
  }

  const admin = createAdminClient()
  const { data: job, error: loadError } = await admin
    .from('jobs')
    .select('id, methodology_path')
    .eq('id', jobId)
    .maybeSingle()

  if (loadError || !job) {
    throw new Error('Could not delete job')
  }

  const path = (job as { methodology_path?: string | null }).methodology_path

  if (typeof path === 'string' && path.length > 0) {
    const { error: storageError } = await admin.storage
      .from('methodologies')
      .remove([path])

    if (storageError) {
      throw new Error('Could not delete job')
    }
  }

  const { error: deleteError } = await admin.from('jobs').delete().eq('id', jobId)

  if (deleteError) {
    throw new Error('Could not delete job')
  }
}
