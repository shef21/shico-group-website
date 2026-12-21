import { insertTeamAlert } from "@/lib/ops/alerts";
import { requireOpsStaff, rejectSpoofedAuthFields } from "@/lib/ops/auth";
import { getOpsDb } from "@/lib/ops/db";
import { jsonError, jsonOk, isSameOrigin } from "@/lib/ops/http";
import { proposeQuoteStructure } from "@/lib/ops/openai";
import { computeQuote } from "@/lib/ops/pricing";
import { heuristicQuoteFromNotes, resolveLineAgainstRateCard } from "@/lib/ops/rate-card";
import type { OpsRateCardItem, QuoteLineInput } from "@/lib/ops/types";
import { asObject, asString, asUuid, asNonNegativeNumber } from "@/lib/ops/validate";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const auth = await requireOpsStaff();
  if (!auth.ok) return jsonError(auth.status, auth.message);
  if (!isSameOrigin(request)) return jsonError(403, "Invalid request origin.");

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return jsonError(400, "Invalid JSON.");
  }
  const body = asObject(raw);
  if (!body) return jsonError(400, "Invalid JSON.");

  const spoof = rejectSpoofedAuthFields(body, auth.context);
  if (spoof) return jsonError(spoof.status, spoof.message);

  const jobId = asUuid(body.job_id);
  const notes = asString(body.notes, 8000);
  if (!jobId || !notes) {
    return jsonError(400, "job_id and notes are required.");
  }
  const markupPct = body.markup_pct === undefined ? 0 : asNonNegativeNumber(body.markup_pct);
  if (markupPct === null || markupPct > 100) {
    return jsonError(400, "markup_pct must be between 0 and 100.");
  }

  const db = await getOpsDb(auth.context);
  const { data: job } = await db
    .from("ops_jobs")
    .select("id")
    .eq("id", jobId)
    .eq("company_id", auth.context.companyId)
    .maybeSingle();
  if (!job) return jsonError(404, "Job not found.");

  const { data: rateRows } = await db
    .from("ops_rate_card_items")
    .select("*")
    .eq("company_id", auth.context.companyId);

  const rateCard = (rateRows ?? []) as OpsRateCardItem[];
  const proposed = await proposeQuoteStructure({
    notes,
    rateCardNames: rateCard.map((r) => r.item_name),
  });

  let lineInputs: QuoteLineInput[] = [];
  let bullets: string[] = [];
  let markup = markupPct;

  if (proposed.ok) {
    lineInputs = proposed.quote.lineItems.map((line) =>
      resolveLineAgainstRateCard(line, rateCard)
    );
    bullets = proposed.quote.summaryBullets;
    if (markupPct === 0) markup = proposed.quote.markupPct;
  } else {
    lineInputs = heuristicQuoteFromNotes(notes, rateCard);
    bullets = [
      "Draft built from the rate card and site notes.",
      "Review every quantity before approving.",
      "Totals include 15% South African VAT.",
    ];
  }

  if (lineInputs.length === 0) {
    return jsonError(
      proposed.ok ? 400 : 503,
      proposed.ok
        ? "No quote lines could be built from those notes."
        : proposed.message
    );
  }

  const totals = computeQuote(lineInputs, markup, bullets);

  const { data: quote, error } = await db
    .from("ops_quotes_and_docs")
    .insert({
      company_id: auth.context.companyId,
      job_id: jobId,
      doc_type: "quote",
      status: "draft",
      line_items: totals.lineItems,
      materials_zar: totals.materialsZar,
      labour_zar: totals.labourZar,
      markup_pct: totals.markupPct,
      vat_zar: totals.vatZar,
      total_zar: totals.totalZar,
      summary_bullets: totals.summaryBullets,
      voice_summary_text: totals.voiceSummaryText,
    })
    .select()
    .single();

  if (error || !quote) return jsonError(500, "Could not save quote draft.");

  await insertTeamAlert(db, {
    companyId: auth.context.companyId,
    jobId,
    message: `Draft quote ready for review (${totals.totalZar} incl. VAT).`,
    severity: "info",
    source: "quote",
  });

  return jsonOk({
    quote,
    openai: proposed.ok ? { configured: true } : { configured: false, message: proposed.message },
  }, 201);
}
