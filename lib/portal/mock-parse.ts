export type ProposedStage = {
  name: string
  description: string
  estimated_duration: string | null
  is_hold_point: boolean
  hold_point_notes: string | null
}

export type MockParseResult = {
  source: 'mock'
  notice: string
  stages: ProposedStage[]
}

export const MOCK_PARSE_NOTICE =
  'These stages are a mock proposal. They are not from a live model parse of the uploaded file. Check and edit them before saving.'

const FIXTURE_STAGES: ProposedStage[] = [
  {
    name: 'Site establishment',
    description: 'Access, protection, and set-out before work starts.',
    estimated_duration: null,
    is_hold_point: false,
    hold_point_notes: null,
  },
  {
    name: 'Surface preparation',
    description: 'Clean, repair, and prepare the substrate.',
    estimated_duration: null,
    is_hold_point: true,
    hold_point_notes: 'Hold until the surface is accepted.',
  },
  {
    name: 'Application',
    description: 'Apply the specified system in sequence.',
    estimated_duration: null,
    is_hold_point: false,
    hold_point_notes: null,
  },
  {
    name: 'Inspection and handover',
    description: 'Final checks and handover to the client.',
    estimated_duration: null,
    is_hold_point: true,
    hold_point_notes: 'Hold until inspection is signed off.',
  },
]

const NUMBERED_LINE =
  /^(?:stage\s*)?(\d+)\s*[.):\-–]\s+(.{2,200})$/i

export function mockParseMethodology(text: string): MockParseResult {
  const fromText = proposeFromText(text)
  const stages = fromText.length >= 2 ? fromText.slice(0, 40) : FIXTURE_STAGES

  return {
    source: 'mock',
    notice: MOCK_PARSE_NOTICE,
    stages,
  }
}

function proposeFromText(text: string): ProposedStage[] {
  const stages: ProposedStage[] = []
  const seen = new Set<string>()

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    const match = line.match(NUMBERED_LINE)

    if (!match) {
      continue
    }

    const name = match[2].trim().replace(/\s+/g, ' ').slice(0, 120)

    if (!name || seen.has(name.toLowerCase())) {
      continue
    }

    seen.add(name.toLowerCase())
    stages.push({
      name,
      description: '',
      estimated_duration: null,
      is_hold_point: false,
      hold_point_notes: null,
    })
  }

  return stages
}
