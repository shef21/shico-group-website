import 'server-only'
import { createHash } from 'crypto'

const WINDOW_MS = 30_000
const recent = new Map<string, number>()

export function isInviteThrottled(jobId: string, email: string): boolean {
  const key = `${jobId}:${createHash('sha256').update(email).digest('hex')}`
  const now = Date.now()

  if (recent.size > 200) {
    for (const [storedKey, lastSeen] of recent) {
      if (now - lastSeen >= WINDOW_MS) {
        recent.delete(storedKey)
      }
    }
  }

  const last = recent.get(key)

  if (last && now - last < WINDOW_MS) {
    return true
  }

  recent.set(key, now)
  return false
}
