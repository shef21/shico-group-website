import { requireOpsStaff, rejectSpoofedAuthFields } from "@/lib/ops/auth";
import { getOpsDb } from "@/lib/ops/db";
import { jsonError, jsonOk, isSameOrigin } from "@/lib/ops/http";
import { interpretTweak } from "@/lib/ops/openai";
import { computeQuote } from "@/lib/ops/pricing";
import { applyTweakInstruction, toQuoteInputs } from "@/lib/ops/tweak";
import type { ComputedQuoteLine, LineKind } from "@/lib/ops/types";
import {
  asBoolean,
  asObject,
  asString,
  asUuid,
  sanitizeLineItemPatch,
} from "@/lib/ops/validate";

type Ctx = { params: { id: string } };

function asLines(value: unknown): ComputedQuoteLine[] {
  if (!Array.isArray(value)) return [];
  return value.filter((line): line is ComputedQuoteLine => {
    if (!line || typeof line !== "object") return false;
    const item = line as ComputedQuoteLine;
    return typeof item.description === "string" && typeof item.unitPriceZar === "number";
  });
}

export async function POST(request: Request, { params }: Ctx) {
  const auth = await requireOpsStaff();
  if (!auth.ok) return jsonError(auth.status, auth.message);
  if (!isSameOrigin(request)) return jsonError(403, "Invalid request origin.");

  const quoteId = asUuid(params.id);
  if (!quoteId) return jsonError(400, "Invalid quote id.");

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

  const db = await getOpsDb(auth.context);
  const { data: quote } = await db
    .from("ops_quotes_and_docs")
    .select("*")
    .eq("id", quoteId)
    .eq("company_id", auth.context.companyId)
    .maybeSingle();
  if (!quote) return jsonError(404, "Quote not found.");
  if (quote.status === "approved") {
    return jsonError(409, "Approved quotes are locked. Generate a new draft to change prices.");
  }

  let lines = asLines(quote.line_items);
  const instruction = asString(body.instruction, 2000);
  const lineIndex = typeof body.line_index === "number" ? body.line_index : null;
  const patch = body.line ? sanitizeLineItemPatch(body.line) : null;
  const saveToRateCard = asBoolean(body.save_to_rate_card) ?? false;

  if (instruction) {
    const interpreted = await interpretTweak({
      instruction,
      lineItems: lines.map((line) => ({
        description: line.description,
        quantity: line.quantity,
        unit: line.unit,
        unitPriceZar: line.unitPriceZar,
        kind: line.kind,
      })),
    });
    const applied = applyTweakInstruction(
      lines,
      interpreted.ok ? interpreted.instruction : instruction
    );
    lines = computeQuote(applied.lines, Number(quote.markup_pct) || 0, quote.summary_bullets ?? []).lineItems;
    if (!applied.matched && !patch) {
      return jsonError(
        400,
        "Could not match that tweak to a line. Edit the price on the line instead."
      );
    }
  }

  if (lineIndex !== null) {
    if (!patch || lineIndex < 0 || lineIndex >= lines.length) {
      return jsonError(400, "Invalid line_index or line patch.");
    }
    const current = lines[lineIndex]!;
    const nextKind: LineKind = patch.kind ?? current.kind;
    const nextPrice = patch.unitPriceZar ?? current.unitPriceZar;
    lines[lineIndex] = {
      ...current,
      ...patch,
      kind: nextKind,
      unitPriceZar: nextPrice,
    };

    if (saveToRateCard) {
      const name = (patch.description ?? current.description).slice(0, 200);
      const unit = patch.unit ?? current.unit;
      await db.from("ops_rate_card_items").upsert(
        {
          company_id: auth.context.companyId,
          item_name: name,
          category: nextKind === "labour" ? "labour" : "material",
          unit,
          unit_price_zar: nextPrice,
          last_checked_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "company_id,item_name,unit" }
      );
    }
  }

  const bullets = Array.isArray(quote.summary_bullets)
    ? quote.summary_bullets.filter((b: unknown): b is string => typeof b === "string")
    : [];
  const totals = computeQuote(toQuoteInputs(lines), Number(quote.markup_pct) || 0, bullets);

  const { data: updated, error } = await db
    .from("ops_quotes_and_docs")
    .update({
      line_items: totals.lineItems,
      materials_zar: totals.materialsZar,
      labour_zar: totals.labourZar,
      vat_zar: totals.vatZar,
      total_zar: totals.totalZar,
      voice_summary_text: totals.voiceSummaryText,
    })
    .eq("id", quoteId)
    .eq("company_id", auth.context.companyId)
    .select()
    .single();

  if (error || !updated) return jsonError(500, "Could not update quote.");
  return jsonOk({ quote: updated });
}
