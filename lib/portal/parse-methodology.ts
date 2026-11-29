import 'server-only'

import { mockParseMethodology, type MockParseResult } from '@/lib/portal/mock-parse'

export type { MockParseResult as MethodologyParseResult }

export async function parseMethodology(text: string): Promise<MockParseResult> {
  return mockParseMethodology(text)
}
