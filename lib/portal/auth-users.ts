import 'server-only'

import { createAdminClient } from '@/lib/supabase/admin'

type AuthUserLookup = {
  id: string
  email_confirmed_at: string | null
}

const PER_PAGE = 1000
const MAX_PAGES = 20

export async function findAuthUserByEmail(
  email: string,
): Promise<AuthUserLookup | null> {
  const target = email.toLowerCase()
  let admin

  try {
    admin = createAdminClient()
  } catch {
    console.error('auth user lookup is not configured')
    throw new Error('auth user lookup failed')
  }

  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: PER_PAGE,
    })

    if (error) {
      console.error('auth user lookup failed')
      throw new Error('auth user lookup failed')
    }

    const users = data?.users ?? []
    const match = users.find((user) => (user.email ?? '').toLowerCase() === target)

    if (match?.id) {
      return {
        id: match.id,
        email_confirmed_at: match.email_confirmed_at ?? null,
      }
    }

    if (users.length < PER_PAGE) {
      return null
    }
  }

  console.error('auth user lookup exceeded page limit')
  throw new Error('auth user lookup failed')
}
