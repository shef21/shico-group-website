import 'server-only'

function readSiteUrl(): string {
  const raw = process.env.SITE_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? ''

  if (!raw.trim()) {
    throw new Error('site URL is not configured')
  }

  let parsed: URL

  try {
    parsed = new URL(raw.trim())
  } catch {
    throw new Error('site URL is invalid')
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('site URL is invalid')
  }

  if (parsed.username || parsed.password) {
    throw new Error('site URL is invalid')
  }

  if (!parsed.hostname) {
    throw new Error('site URL is invalid')
  }

  return parsed.origin
}

export function appOrigin(): string {
  try {
    return readSiteUrl()
  } catch (error) {
    const message = error instanceof Error ? error.message : 'site URL is invalid'
    console.error(message)
    throw new Error(message)
  }
}
