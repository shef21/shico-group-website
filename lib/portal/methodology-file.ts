export const MAX_METHODOLOGY_BYTES = 10 * 1024 * 1024
export const SIGNED_URL_SECONDS = 120
export const METHODOLOGY_BUCKET = 'methodologies'

export type MethodologyKind = 'pdf' | 'docx'

const PDF_MAGIC = new TextEncoder().encode('%PDF')
const ZIP_MAGIC = new Uint8Array([0x50, 0x4b])
const DOCX_DOCUMENT_XML = new TextEncoder().encode('word/document.xml')

export function assertMethodologySize(byteLength: number): void {
  if (!Number.isFinite(byteLength) || byteLength <= 0 || byteLength > MAX_METHODOLOGY_BYTES) {
    throw new Error('methodology file rejected')
  }
}

export function detectMethodologyKind(bytes: Uint8Array): MethodologyKind | null {
  if (bytes.byteLength < 5 || bytes.byteLength > MAX_METHODOLOGY_BYTES) {
    return null
  }

  if (hasPrefix(bytes, PDF_MAGIC)) {
    return 'pdf'
  }

  if (hasPrefix(bytes, ZIP_MAGIC) && containsBytes(bytes, DOCX_DOCUMENT_XML)) {
    return 'docx'
  }

  return null
}

export function methodologyObjectPath(jobId: string, kind: MethodologyKind, objectId: string): string {
  return `${jobId}/${objectId}.${kind}`
}

export function isMethodologyObjectPath(jobId: string, path: string): boolean {
  const pattern = new RegExp(
    `^${jobId}/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\\.(pdf|docx)$`,
    'i',
  )

  return pattern.test(path) && !path.includes('..') && !path.includes('\\')
}

export function sanitizeMethodologyFilename(name: string): string {
  const base = name.replace(/[/\\]/g, '').trim()
  const cleaned = base.replace(/[^\w.\- ()[\]]+/g, '_').slice(0, 120)
  return cleaned.length > 0 ? cleaned : 'methodology'
}

function hasPrefix(bytes: Uint8Array, prefix: Uint8Array): boolean {
  if (bytes.byteLength < prefix.byteLength) {
    return false
  }

  for (let i = 0; i < prefix.byteLength; i += 1) {
    if (bytes[i] !== prefix[i]) {
      return false
    }
  }

  return true
}

function containsBytes(haystack: Uint8Array, needle: Uint8Array): boolean {
  if (needle.byteLength === 0 || haystack.byteLength < needle.byteLength) {
    return false
  }

  outer: for (let i = 0; i <= haystack.byteLength - needle.byteLength; i += 1) {
    for (let j = 0; j < needle.byteLength; j += 1) {
      if (haystack[i + j] !== needle[j]) {
        continue outer
      }
    }

    return true
  }

  return false
}
