'use server'

import { redirect } from 'next/navigation'
import { requireStaffAal2 } from '@/lib/portal/auth'
import { jobIdSchema, saveStagesSchema } from '@/lib/portal/job-input'
import { createClient } from '@/lib/supabase/server'

export async function saveStages(input: unknown) {
  await requireStaffAal2()

  const parsed = saveStagesSchema.safeParse(input)

  if (!parsed.success) {
    const jobId = typeof (input as { job_id?: unknown })?.job_id === 'string'
      ? (input as { job_id: string }).job_id
      : ''
    const fallback = jobIdSchema.safeParse(jobId).success
      ? `/portal/admin/jobs/${jobId}?error=stages`
      : '/portal/admin?error=stages'
    redirect(fallback)
  }

  const { job_id: jobId, stages } = parsed.data
  const fail = `/portal/admin/jobs/${jobId}?error=stages`
  const notDraft = `/portal/admin/jobs/${jobId}?error=not-draft`
  const supabase = createClient()
  const { data: job, error: jobError } = await supabase
    .from('jobs')
    .select('id, status')
    .eq('id', jobId)
    .maybeSingle()

  if (jobError || !job) {
    redirect(fail)
  }

  if ((job as { status?: string }).status !== 'draft') {
    redirect(notDraft)
  }

  const { data: stillDraft, error: lockError } = await supabase
    .from('jobs')
    .update({ current_stage_id: null })
    .eq('id', jobId)
    .eq('status', 'draft')
    .select('id')
    .maybeSingle()

  if (lockError) {
    redirect(fail)
  }

  if (!stillDraft) {
    redirect(notDraft)
  }

  const { error: deleteError } = await supabase.from('job_stages').delete().eq('job_id', jobId)

  if (deleteError) {
    redirect(fail)
  }

  if (stages.length === 0) {
    redirect(`/portal/admin/jobs/${jobId}?saved=1`)
  }

  const rows = stages.map((stage, index) => ({
    job_id: jobId,
    sort_order: index,
    name: stage.name,
    description: stage.description,
    estimated_duration: stage.estimated_duration,
    is_hold_point: stage.is_hold_point,
    hold_point_notes: stage.hold_point_notes,
    status: 'pending',
  }))

  const { data: inserted, error: insertError } = await supabase
    .from('job_stages')
    .insert(rows)
    .select('id, sort_order')

  if (insertError || !inserted) {
    redirect(fail)
  }

  const first = (inserted as Array<{ id: string; sort_order: number }>).find(
    (row) => row.sort_order === 0,
  )

  if (first) {
    const { error: currentError } = await supabase
      .from('jobs')
      .update({ current_stage_id: first.id })
      .eq('id', jobId)
      .eq('status', 'draft')

    if (currentError) {
      redirect(fail)
    }
  }

  redirect(`/portal/admin/jobs/${jobId}?saved=1`)
}

export async function publishJob(formData: FormData) {
  await requireStaffAal2()

  const parsedId = jobIdSchema.safeParse(formData.get('job_id'))

  if (!parsedId.success) {
    redirect('/portal/admin?error=publish')
  }

  const jobId = parsedId.data
  const fail = `/portal/admin/jobs/${jobId}?error=publish`
  const supabase = createClient()
  const { data: job, error: jobError } = await supabase
    .from('jobs')
    .select('id, status')
    .eq('id', jobId)
    .maybeSingle()

  if (jobError || !job) {
    redirect(fail)
  }

  if ((job as { status?: string }).status !== 'draft') {
    redirect(fail)
  }

  const { count, error: countError } = await supabase
    .from('job_stages')
    .select('id', { count: 'exact', head: true })
    .eq('job_id', jobId)

  if (countError || !count) {
    redirect(fail)
  }

  const { error: publishError } = await supabase
    .from('jobs')
    .update({ status: 'active' })
    .eq('id', jobId)
    .eq('status', 'draft')

  if (publishError) {
    redirect(fail)
  }

  redirect(`/portal/admin/jobs/${jobId}?published=1`)
}
