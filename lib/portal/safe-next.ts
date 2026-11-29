const DEFAULT_NEXT_PATH = '/portal'

export function safeNextPath(raw: string | null | undefined): string {
  if (typeof raw !== 'string' || raw.length === 0) {
    return DEFAULT_NEXT_PATH
  }

  let value = raw
  try {
    value = decodeURIComponent(raw)
  } catch {
    return DEFAULT_NEXT_PATH
  }

  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) {
    return DEFAULT_NEXT_PATH
  }

  if (value.includes('://') || value.includes('\\')) {
    return DEFAULT_NEXT_PATH
  }

  return value
}

export function safeRedirectUrl(
  raw: string | null | undefined,
  origin: string,
): URL {
  const next = safeNextPath(raw)
  const url = new URL(next, origin)

  if (url.origin !== origin) {
    return new URL(DEFAULT_NEXT_PATH, origin)
  }

  return url
}
