import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { insertTeamAlert } from "./alerts";
import { scanTextToQuote, summarizeExtractedText } from "./document-scan";
import { extractDocumentText, needsOcr } from "./extract";
import type { DocumentKind, OpsRateCardItem } from "./types";

export async function extractAndMaybeQuote(input: {
  db: SupabaseClient;
  companyId: string;
  jobId: string;
  documentId: string;
  kind: DocumentKind;
  bytes: Uint8Array;
  markupPct: number;
}) {
  const text = extractDocumentText(input.kind, input.bytes);
  const ocr = needsOcr(input.kind, text);
  const summary = summarizeExtractedText(text);

  if (ocr && text.trim().length < 8) {
    const { data: document } = await input.db
      .from("ops_documents")
      .update({
        extracted_text: text || null,
        extracted_summary: "Image or scanned file — text extraction needs OCR.",
        status: "needs_ocr",
        updated_at: new Date().toISOString(),
      })
      .eq("id", input.documentId)
      .eq("company_id", input.companyId)
      .select()
      .single();
    return {
      document,
      quote: null,
      openai: {
        configured: false,
        message: "Scanned files need OCR. Type notes or upload CSV/XLSX.",
      },
    };
  }

  const { data: rateRows } = await input.db
    .from("ops_rate_card_items")
    .select("*")
    .eq("company_id", input.companyId);
  const rateCard = (rateRows ?? []) as OpsRateCardItem[];
  const scan = await scanTextToQuote({
    text,
    rateCard,
    markupPct: input.markupPct,
  });

  let quote = null;
  if (scan.totals) {
    const { data: saved } = await input.db
      .from("ops_quotes_and_docs")
      .insert({
        company_id: input.companyId,
        job_id: input.jobId,
        doc_type: "quote",
        status: "draft",
        line_items: scan.totals.lineItems,
        materials_zar: scan.totals.materialsZar,
        labour_zar: scan.totals.labourZar,
        markup_pct: scan.totals.markupPct,
        vat_zar: scan.totals.vatZar,
        total_zar: scan.totals.totalZar,
        summary_bullets: scan.totals.summaryBullets,
        voice_summary_text: scan.totals.voiceSummaryText,
      })
      .select()
      .single();
    quote = saved;
    if (saved) {
      await insertTeamAlert(input.db, {
        companyId: input.companyId,
        jobId: input.jobId,
        message: `Draft quote from uploaded BOQ ready for review (${scan.totals.totalZar} incl. VAT).`,
        severity: "info",
        source: "quote",
      });
    }
  }

  const { data: document } = await input.db
    .from("ops_documents")
    .update({
      extracted_text: text || null,
      extracted_summary: summary,
      parsed_boq: scan.parsedBoq,
      status: quote ? "quoted" : text ? "extracted" : "failed",
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.documentId)
    .eq("company_id", input.companyId)
    .select()
    .single();

  return { document, quote, openai: scan.openai };
}
