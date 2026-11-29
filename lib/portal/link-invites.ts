import 'server-only'

import { createAdminClient } from '@/lib/supabase/admin'

export async function linkPendingInvites(userId: string, email: string | undefined) {
  if (!email) {
    return
  }

  const admin = createAdminClient()
  const { data, error } = await admin.auth.admin.getUserById(userId)

  if (error || !data.user?.email_confirmed_at) {
    return
  }

  const authEmail = (data.user.email ?? '').toLowerCase()

  if (!authEmail || authEmail !== email.trim().toLowerCase()) {
    return
  }

  const { data: invites, error: inviteError } = await admin
    .from('client_invites')
    .select('id, job_id')
    .eq('email', authEmail)
    .is('accepted_at', null)

  if (inviteError || !invites) {
    return
  }

  const acceptedAt = new Date().toISOString()

  for (const invite of invites) {
    const { data: job } = await admin
      .from('jobs')
      .select('id, client_user_id')
      .eq('id', invite.job_id)
      .maybeSingle()

    if (!job) {
      continue
    }

    const clientUserId = (job as { client_user_id?: string | null }).client_user_id

    if (clientUserId && clientUserId !== userId) {
      continue
    }

    if (!clientUserId) {
      const { error: linkError } = await admin
        .from('jobs')
        .update({ client_user_id: userId })
        .eq('id', invite.job_id)
        .is('client_user_id', null)

      if (linkError) {
        continue
      }
    }

    await admin
      .from('client_invites')
      .update({ accepted_at: acceptedAt })
      .eq('id', invite.id)
  }
}
