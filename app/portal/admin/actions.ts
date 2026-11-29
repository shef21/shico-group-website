'use server'

import { randomBytes } from 'crypto'
import { redirect } from 'next/navigation'
import { requireStaffAal2 } from '@/lib/portal/auth'
import { findAuthUserByEmail } from '@/lib/portal/auth-users'
import { appOrigin } from '@/lib/portal/app-origin'
import { createJobSchema, inviteClientSchema, jobIdSchema } from '@/lib/portal/job-input'
import { isInviteThrottled } from '@/lib/portal/invite-guard'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { getSupabasePublicEnv } from '@/lib/supabase/public-env'

function newJobNumber() {
  const year = new Date().getUTCFullYear()
  const suffix = randomBytes(3).toString('hex').toUpperCase()
  return `SPC-${year}-${suffix}`
}

export async function createJob(formData: FormData) {
  await requireStaffAal2()

  if (!getSupabasePublicEnv()) {
    redirect('/portal/admin/jobs/new?error=create')
  }

  const parsed = createJobSchema.safeParse({
    title: formData.get('title'),
    job_type: formData.get('job_type'),
    site_name: formData.get('site_name') ?? undefined,
  })

  if (!parsed.success) {
    redirect('/portal/admin/jobs/new?error=create')
  }

  const supabase = await createClient()

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const { data, error } = await supabase
      .from('jobs')
      .insert({
        job_number: newJobNumber(),
        title: parsed.data.title,
        job_type: parsed.data.job_type,
        site_name: parsed.data.site_name,
        status: 'draft',
      })
      .select('id')
      .single()

    if (!error && data?.id) {
      redirect(`/portal/admin/jobs/${data.id}`)
    }

    if (error?.code !== '23505') {
      break
    }
  }

  redirect('/portal/admin/jobs/new?error=create')
}

export async function inviteClient(formData: FormData) {
  const staff = await requireStaffAal2()
  const parsed = inviteClientSchema.safeParse({
    job_id: formData.get('job_id'),
    email: formData.get('email'),
    full_name: formData.get('full_name') ?? undefined,
  })

  if (!parsed.success) {
    const jobId = String(formData.get('job_id') ?? '')
    const fallback = jobIdSchema.safeParse(jobId).success
      ? `/portal/admin/jobs/${jobId}?error=invite`
      : '/portal/admin?error=invite'
    redirect(fallback)
  }

  const { job_id: jobId, email, full_name: fullName } = parsed.data
  const fail = `/portal/admin/jobs/${jobId}?error=invite`

  if (isInviteThrottled(jobId, email)) {
    redirect(fail)
  }

  const supabase = await createClient()
  const { data: job, error: jobError } = await supabase
    .from('jobs')
    .select('id, client_user_id')
    .eq('id', jobId)
    .maybeSingle()

  if (jobError || !job) {
    redirect(fail)
  }

  const linkedId = (job as { client_user_id?: string | null }).client_user_id

  const { data: openInvite } = await supabase
    .from('client_invites')
    .select('id')
    .eq('job_id', jobId)
    .eq('email', email)
    .is('accepted_at', null)
    .maybeSingle()

  if (openInvite) {
    redirect(fail)
  }

  let existing: { id: string; email_confirmed_at: string | null } | null = null

  try {
    existing = await findAuthUserByEmail(email)
  } catch {
    redirect(fail)
  }

  if (existing) {
    if (linkedId && linkedId !== existing.id) {
      redirect(fail)
    }

    if (!existing.email_confirmed_at) {
      const { error: pendingError } = await supabase.from('client_invites').insert({
        email,
        full_name: fullName,
        job_id: jobId,
        invited_by: staff.userId,
      })

      if (pendingError && pendingError.code !== '23505') {
        redirect(fail)
      }

      redirect(`/portal/admin/jobs/${jobId}?invited=1`)
    }

    if (!linkedId) {
      const { error: linkError } = await supabase
        .from('jobs')
        .update({ client_user_id: existing.id })
        .eq('id', jobId)
        .is('client_user_id', null)

      if (linkError) {
        redirect(fail)
      }
    }

    const { error: inviteRowError } = await supabase.from('client_invites').insert({
      email,
      full_name: fullName,
      job_id: jobId,
      invited_by: staff.userId,
      accepted_at: new Date().toISOString(),
    })

    if (inviteRowError && inviteRowError.code !== '23505') {
      redirect(fail)
    }

    redirect(`/portal/admin/jobs/${jobId}?invited=1`)
  }

  if (linkedId) {
    redirect(fail)
  }

  let origin: string

  try {
    origin = appOrigin()
  } catch {
    redirect(fail)
  }

  let inviteError = true

  try {
    const admin = createAdminClient()
    const invited = await admin.auth.admin.inviteUserByEmail(email, {
      data: { full_name: fullName },
      redirectTo: `${origin}/portal/auth/callback`,
    })
    inviteError = Boolean(invited.error)
  } catch {
    inviteError = true
  }

  if (inviteError) {
    redirect(fail)
  }

  const { error: insertError } = await supabase.from('client_invites').insert({
    email,
    full_name: fullName,
    job_id: jobId,
    invited_by: staff.userId,
  })

  if (insertError) {
    redirect(fail)
  }

  redirect(`/portal/admin/jobs/${jobId}?invited=1`)
}

export async function deleteJob(jobId: string) {
  await requireStaffAal2()

  const parsedId = jobIdSchema.safeParse(jobId)

  if (!parsedId.success) {
    throw new Error('Could not delete job')
  }

  const admin = createAdminClient()
  const { data: job, error: loadError } = await admin
    .from('jobs')
    .select('id, methodology_path')
    .eq('id', parsedId.data)
    .maybeSingle()

  if (loadError || !job) {
    throw new Error('Could not delete job')
  }

  const path = (job as { methodology_path?: string | null }).methodology_path

  const { error: deleteError } = await admin
    .from('jobs')
    .delete()
    .eq('id', parsedId.data)

  if (deleteError) {
    throw new Error('Could not delete job')
  }

  if (typeof path === 'string' && path.length > 0) {
    const { error: storageError } = await admin.storage
      .from('methodologies')
      .remove([path])

    if (storageError) {
      console.error('methodology file removal failed', parsedId.data)
    }
  }
}
