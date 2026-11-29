import 'server-only'

type AuthUserLookup = {
  id: string
  email_confirmed_at: string | null
}

function serviceAuthHeaders() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !key) {
    return null
  }

  return { url, key }
}

export async function findAuthUserByEmail(
  email: string,
): Promise<AuthUserLookup | null> {
  const env = serviceAuthHeaders()

  if (!env) {
    return null
  }

  const endpoint = new URL('/auth/v1/admin/users', env.url)
  endpoint.searchParams.set('email', email)

  const response = await fetch(endpoint, {
    headers: {
      Authorization: `Bearer ${env.key}`,
      apikey: env.key,
    },
    cache: 'no-store',
  })

  if (!response.ok) {
    return null
  }

  const body = (await response.json()) as
    | { users?: Array<{ id?: string; email?: string; email_confirmed_at?: string | null }> }
    | { id?: string; email?: string; email_confirmed_at?: string | null }

  const users = Array.isArray((body as { users?: unknown }).users)
    ? (body as { users: Array<{ id?: string; email?: string; email_confirmed_at?: string | null }> }).users
    : body && 'id' in body
      ? [body]
      : []

  const match = users.find(
    (user) => (user.email ?? '').toLowerCase() === email,
  )

  if (!match?.id) {
    return null
  }

  return {
    id: match.id,
    email_confirmed_at: match.email_confirmed_at ?? null,
  }
}
