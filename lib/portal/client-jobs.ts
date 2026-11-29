import 'server-only'

import { notFound } from 'next/navigation'
import { requirePortalUser } from '@/lib/portal/auth'
import { CLIENT_JOB_STATUSES, jobIdSchema } from '@/lib/portal/job-input'
import { createClient } from '@/lib/supabase/server'

export const CLIENT_JOB_COLUMNS =
  'id, job_number, title, job_type, site_name, status, current_stage_id, last_updated_at, created_at' as const

export const CLIENT_STAGE_COLUMNS =
  'id, sort_order, name, description, estimated_duration, is_hold_point, status, completed_at, completed_note' as const

export type ClientJobRow = {
  id: string
  job_number: string
  title: string
  job_type: string
  site_name: string | null
  status: 'active' | 'completed'
  current_stage_id: string | null
  last_updated_at: string
  created_at: string
}

export type ClientStageRow = {
  id: string
  sort_order: number
  name: string
  description: string | null
  estimated_duration: string | null
  is_hold_point: boolean
  status: 'pending' | 'in_progress' | 'completed'
  completed_at: string | null
  completed_note: string | null
}

export async function listClientJobs(): Promise<ClientJobRow[]> {
  const user = await requirePortalUser()
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('jobs')
    .select(CLIENT_JOB_COLUMNS)
    .eq('client_user_id', user.userId)
    .in('status', [...CLIENT_JOB_STATUSES])
    .order('last_updated_at', { ascending: false })

  if (error) {
    return []
  }

  return (data ?? []) as ClientJobRow[]
}

export async function getClientJob(jobId: string): Promise<{
  job: ClientJobRow
  stages: ClientStageRow[]
}> {
  const parsedId = jobIdSchema.safeParse(jobId)

  if (!parsedId.success) {
    notFound()
  }

  const user = await requirePortalUser()
  const supabase = await createClient()
  const { data: job, error } = await supabase
    .from('jobs')
    .select(CLIENT_JOB_COLUMNS)
    .eq('id', parsedId.data)
    .eq('client_user_id', user.userId)
    .in('status', [...CLIENT_JOB_STATUSES])
    .maybeSingle()

  if (error || !job) {
    notFound()
  }

  const { data: stages, error: stageError } = await supabase
    .from('job_stages')
    .select(CLIENT_STAGE_COLUMNS)
    .eq('job_id', parsedId.data)
    .order('sort_order', { ascending: true })

  if (stageError) {
    notFound()
  }

  return {
    job: job as ClientJobRow,
    stages: (stages ?? []) as ClientStageRow[],
  }
}
