import mammoth from 'mammoth'
import { extractText, getDocumentProxy } from 'unpdf'
import { detectMethodologyKind, type MethodologyKind } from './methodology-file'

const MAX_PDF_PAGES = 40

export async function extractMethodologyText(
  bytes: Uint8Array,
  kind: MethodologyKind,
): Promise<string> {
  if (kind === 'pdf') {
    return extractPdf(bytes)
  }

  return extractDocx(bytes)
}

export function classifyMethodologyBytes(bytes: Uint8Array): MethodologyKind {
  const kind = detectMethodologyKind(bytes)

  if (!kind) {
    throw new Error('methodology file rejected')
  }

  return kind
}

async function extractPdf(bytes: Uint8Array): Promise<string> {
  const data = Uint8Array.from(bytes)
  const pdf = await getDocumentProxy(data)

  if (pdf.numPages > MAX_PDF_PAGES) {
    throw new Error('methodology file rejected')
  }

  const extracted = await extractText(pdf, { mergePages: true })
  return extracted.text
}

async function extractDocx(bytes: Uint8Array): Promise<string> {
  const result = await mammoth.extractRawText({ buffer: Buffer.from(bytes) })
  return result.value ?? ''
}
