import type { SupabaseClient } from '@supabase/supabase-js'

export type PortalRole = 'admin' | 'client'
export type PortalAal = 'aal1' | 'aal2'

export type PortalUser = {
  userId: string
  role: PortalRole
  aal: PortalAal
}

function readAal(value: unknown): PortalAal {
  return value === 'aal2' ? 'aal2' : 'aal1'
}

export async function readPortalUser(
  supabase: SupabaseClient,
): Promise<PortalUser | null> {
  const { data, error } = await supabase.auth.getUser()

  if (error || !data.user) {
    return null
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', data.user.id)
    .maybeSingle()

  if (profileError || !profile) {
    return null
  }

  const role = (profile as { role?: string }).role

  if (role !== 'admin' && role !== 'client') {
    return null
  }

  let aal: PortalAal = 'aal1'

  try {
    const { data: claimsData } = await supabase.auth.getClaims()
    aal = readAal(
      (claimsData?.claims as { aal?: string } | undefined)?.aal,
    )
  } catch {
    aal = 'aal1'
  }

  return { userId: data.user.id, role, aal }
}
