import type {
  ALERT_SEVERITIES,
  DOC_TYPES,
  DOCUMENT_KINDS,
  DOCUMENT_STATUSES,
  ENTRY_CATEGORIES,
  QUOTE_STATUSES,
  RATE_CARD_CATEGORIES,
  ROUTING_STATUSES,
  STAFF_ROLES,
  VOICE_SOURCES,
} from "./constants";

export type StaffRole = (typeof STAFF_ROLES)[number];
export type VoiceSource = (typeof VOICE_SOURCES)[number];
export type RoutingStatus = (typeof ROUTING_STATUSES)[number];
export type EntryCategory = (typeof ENTRY_CATEGORIES)[number];
export type DocType = (typeof DOC_TYPES)[number];
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];
export type AlertSeverity = (typeof ALERT_SEVERITIES)[number];
export type RateCardCategory = (typeof RATE_CARD_CATEGORIES)[number];
export type LineKind = "material" | "labour";

export type OpsStaffContext = {
  source: "staff";
  userId: string;
  role: StaffRole;
  companyId: string;
};

export type OpsDeviceContext = {
  source: "device";
  userId: null;
  role: "device";
  companyId: string;
};

export type OpsAuthContext = OpsStaffContext | OpsDeviceContext;

export type QuoteLineInput = {
  description: string;
  quantity: number;
  unit: string;
  unitPriceZar: number;
  kind: LineKind;
  coveragePerUnit?: number | null;
  wastePct?: number;
  areaOrMeasure?: number | null;
};

export type ComputedQuoteLine = {
  description: string;
  quantity: number;
  unit: string;
  unitPriceZar: number;
  kind: LineKind;
  wastePct: number;
  coveragePerUnit: number | null;
  lineTotalZar: number;
  savedToRateCard?: boolean;
};

export type QuoteTotals = {
  materialsZar: number;
  labourZar: number;
  markupPct: number;
  subtotalZar: number;
  markedUpZar: number;
  vatZar: number;
  totalZar: number;
  lineItems: ComputedQuoteLine[];
  summaryBullets: string[];
  voiceSummaryText: string;
};

export type OpsJob = {
  id: string;
  company_id: string;
  title: string;
  client_name: string;
  suburb_or_site: string;
  aliases: string[];
  status: string;
  created_at: string;
};

export type OpsVoiceNote = {
  id: string;
  company_id: string;
  job_id: string | null;
  source: VoiceSource;
  audio_url: string | null;
  transcript: string | null;
  routing_confidence: number | null;
  routing_status: RoutingStatus;
  created_at: string;
};

export type OpsJobEntry = {
  id: string;
  company_id: string;
  job_id: string;
  voice_note_id: string | null;
  category: EntryCategory;
  title: string;
  content: string;
  metadata: Record<string, unknown>;
  created_at: string;
};

export type OpsRateCardItem = {
  id: string;
  company_id: string;
  item_name: string;
  category: RateCardCategory;
  unit: string;
  unit_price_zar: number;
  coverage_per_unit: number | null;
  supplier_source: string | null;
  source_url: string | null;
  last_checked_at: string | null;
  updated_at: string;
};

export type OpsQuote = {
  id: string;
  company_id: string;
  job_id: string;
  doc_type: DocType;
  status: QuoteStatus;
  line_items: ComputedQuoteLine[];
  materials_zar: number;
  labour_zar: number;
  markup_pct: number;
  vat_zar: number;
  total_zar: number;
  summary_bullets: string[];
  voice_summary_text: string | null;
  approved_by: string | null;
  approved_at: string | null;
  created_at: string;
};

export type AlertSource = "voice" | "quote" | "methodology" | "safety_file" | "manual";

export type OpsAlert = {
  id: string;
  company_id: string;
  job_id: string | null;
  voice_note_id: string | null;
  message: string;
  severity: AlertSeverity;
  is_read: boolean;
  source?: AlertSource;
  created_at: string;
};

export type DocumentKind = (typeof DOCUMENT_KINDS)[number];
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number];

export type ParsedBoqItem = {
  description: string;
  quantity: number;
  unit: string;
  unitPriceZar: number | null;
  kind: LineKind;
};

export type OpsDocument = {
  id: string;
  company_id: string;
  job_id: string;
  original_filename: string;
  storage_path: string;
  mime_type: string;
  byte_size: number;
  extracted_text: string | null;
  extracted_summary: string | null;
  parsed_boq: ParsedBoqItem[];
  status: DocumentStatus;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type MethodologyJobInput = {
  title: string;
  clientName: string;
  suburbOrSite: string;
  scopeNotes: string[];
  safetyNotes: string[];
  boqLines: string[];
  programmeNotes: string[];
};
