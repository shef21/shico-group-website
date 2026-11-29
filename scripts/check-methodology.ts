import { writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { extractMethodologyText } from '../lib/portal/extract-methodology'
import {
  assertMethodologySize,
  detectMethodologyKind,
  MAX_METHODOLOGY_BYTES,
} from '../lib/portal/methodology-file'
import { mockParseMethodology } from '../lib/portal/mock-parse'

function fail(message: string): never {
  throw new Error(message)
}

function assert(condition: unknown, message: string) {
  if (!condition) {
    fail(message)
  }
}

function makePdf(lines: string[]): Uint8Array {
  const text = lines.map((line, index) => (index === 0 ? line : `0 -18 Td\n(${line}) Tj`)).join('\n')
  const stream = `BT\n/F1 12 Tf\n72 720 Td\n(${lines[0]}) Tj\n${lines
    .slice(1)
    .map((line) => `0 -18 Td\n(${line}) Tj`)
    .join('\n')}\nET\n`

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}endstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ]

  let body = '%PDF-1.4\n'
  const offsets = [0]

  for (const object of objects) {
    offsets.push(body.length)
    body += object
  }

  const xrefStart = body.length
  let xref = `xref\n0 6\n0000000000 65535 f \n`

  for (let i = 1; i <= 5; i += 1) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`
  }

  body += xref
  body += `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`
  void text
  return new TextEncoder().encode(body)
}

function makeZipWithoutDocumentXml(): Uint8Array {
  // Empty ZIP end-of-central-directory. Magic PK, but not a DOCX.
  return Uint8Array.from([
    0x50, 0x4b, 0x05, 0x06, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
  ])
}

async function main() {
  const pdf = makePdf([
    'Stage 1: Site establishment',
    'Stage 2: Surface preparation',
    'Stage 3: Coating application',
    'Stage 4: Inspection and handover',
  ])
  const pdfPath = join(tmpdir(), 'shico-phase4-methodology.pdf')
  writeFileSync(pdfPath, pdf)

  assert(detectMethodologyKind(pdf) === 'pdf', 'real PDF must pass the type check')

  let sizeRejected = false
  try {
    assertMethodologySize(MAX_METHODOLOGY_BYTES + 1)
  } catch {
    sizeRejected = true
  }
  assert(sizeRejected, 'oversize buffer must be rejected')

  const renamed = new TextEncoder().encode('this is not a pdf')
  assert(detectMethodologyKind(renamed) === null, 'renamed non-PDF must be rejected')

  const fakeZip = makeZipWithoutDocumentXml()
  assert(detectMethodologyKind(fakeZip) === null, 'zip without word/document.xml must be rejected')

  const text = await extractMethodologyText(pdf, 'pdf')
  assert(/Site establishment/i.test(text), 'PDF text extraction must include stage 1')
  assert(/Inspection and handover/i.test(text), 'PDF text extraction must include stage 4')

  const parsed = mockParseMethodology(text)
  assert(parsed.source === 'mock', 'parse source must be mock')
  assert(parsed.notice.toLowerCase().includes('not from a live model'), 'mock notice required')
  assert(parsed.stages.length >= 4, 'mock parse must propose multiple stages')
  assert(
    parsed.stages.some((stage) => /site establishment/i.test(stage.name)),
    'mock parse must turn extracted headings into stages',
  )

  console.log('methodology file checks passed')
  console.log(`throwaway pdf: ${pdfPath}`)
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'check failed')
  process.exit(1)
})
