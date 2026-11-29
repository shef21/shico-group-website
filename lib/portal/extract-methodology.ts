import { extractText, getDocumentProxy } from 'unpdf'
import { detectMethodologyKind, type MethodologyKind } from './methodology-file'

const MAX_PDF_PAGES = 40

export async function extractMethodologyText(bytes: Uint8Array): Promise<string> {
  const kind = classifyMethodologyBytes(bytes)

  if (kind !== 'pdf') {
    throw new Error('methodology file rejected')
  }

  return extractPdf(bytes)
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
