import { redirect } from 'next/navigation'
import { portalDestination } from '@/lib/portal/paths'
import { readPortalUser, type PortalUser } from '@/lib/portal/role'
import { createClient } from '@/lib/supabase/server'
import { getSupabasePublicEnv } from '@/lib/supabase/public-env'

export async function getVerifiedPortalUser(): Promise<PortalUser | null> {
  if (!getSupabasePublicEnv()) {
    return null
  }

  try {
    return await readPortalUser(await createClient())
  } catch {
    return null
  }
}

export async function requirePortalUser() {
  const user = await getVerifiedPortalUser()

  if (!user) {
    redirect('/portal/login')
  }

  return user
}

export async function requireAdmin() {
  const user = await requirePortalUser()

  if (user.role !== 'admin') {
    redirect('/portal/jobs')
  }

  return user
}

export async function requireStaffAal2() {
  const user = await requireAdmin()

  if (user.aal !== 'aal2') {
    redirect('/portal/mfa')
  }

  return user
}

export function redirectPortalHome(user: PortalUser): never {
  redirect(portalDestination(user.role, user.aal))
}
