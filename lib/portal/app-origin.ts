import 'server-only'
import { headers } from 'next/headers'

export function appOrigin(): string | null {
  const headerStore = headers()
  const host = headerStore.get('x-forwarded-host') ?? headerStore.get('host')
  const proto = headerStore.get('x-forwarded-proto') ?? 'http'

  if (!host || !/^[a-z0-9.-]+(?::\d+)?$/i.test(host)) {
    return null
  }

  if (proto !== 'http' && proto !== 'https') {
    return null
  }

  return `${proto}://${host}`
}
