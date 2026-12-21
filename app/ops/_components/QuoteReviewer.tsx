"use client";

import { useMemo, useState } from "react";
import type { OpsQuote } from "@/lib/ops/types";
import { formatZar } from "@/lib/ops/pricing";

export default function QuoteReviewer({ quote: initial }: { quote: OpsQuote }) {
  const [quote, setQuote] = useState(initial);
  const [showLines, setShowLines] = useState(false);
  const [instruction, setInstruction] = useState("");
  const [saveToRateCard, setSaveToRateCard] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const locked = quote.status === "approved";

  const bullets = useMemo(() => {
    const list = [...(Array.isArray(quote.summary_bullets) ? quote.summary_bullets : [])];
    while (list.length < 3) list.push("");
    return list.slice(0, 3);
  }, [quote.summary_bullets]);

  function speak() {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const text = quote.voice_summary_text || "Quote summary is not ready.";
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1;
    window.speechSynthesis.speak(utterance);
  }

  function startVoiceTweak() {
    const SpeechEngine = (
      window as unknown as {
        webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
        SpeechRecognition?: new () => BrowserSpeechRecognition;
      }
    ).webkitSpeechRecognition || (
      window as unknown as {
        SpeechRecognition?: new () => BrowserSpeechRecognition;
      }
    ).SpeechRecognition;
    if (!SpeechEngine) {
      setError("Voice typing is not available in this browser. Type the tweak instead.");
      return;
    }
    const rec = new SpeechEngine();
    rec.lang = "en-ZA";
    rec.onresult = (event) => {
      const said = event.results[0]?.[0]?.transcript ?? "";
      setInstruction(said);
    };
    rec.onend = () => setListening(false);
    setListening(true);
    rec.start();
  }

  async function tweak(payload: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/ops/quotes/${quote.id}/tweak`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string; quote?: OpsQuote };
      if (!res.ok || !data.quote) {
        setError(data.error || "Could not update quote.");
        return;
      }
      setQuote(data.quote);
      setInstruction("");
    } catch {
      setError("Could not update quote.");
    } finally {
      setBusy(false);
    }
  }

  async function approve() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/ops/quotes/${quote.id}/approve`, { method: "POST" });
      const data = (await res.json()) as { error?: string; quote?: OpsQuote };
      if (!res.ok || !data.quote) {
        setError(data.error || "Could not approve.");
        return;
      }
      setQuote(data.quote);
    } catch {
      setError("Could not approve.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <p className="text-sm font-semibold uppercase tracking-widest text-black/50">
        {quote.status === "approved" ? "Approved" : "Draft — review before sending"}
      </p>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Materials" value={formatZar(Number(quote.materials_zar))} />
        <Stat label="Labour" value={formatZar(Number(quote.labour_zar))} />
        <Stat label="Total incl. 15% VAT" value={formatZar(Number(quote.total_zar))} accent />
      </div>

      <ul className="space-y-2 text-lg">
        {bullets.map((bullet, index) => (
          <li key={index} className={bullet ? "font-medium" : "text-black/30"}>
            {bullet || "—"}
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={speak}
          className="rounded-sm bg-black px-5 py-3 font-semibold text-white"
        >
          Play 15-second summary
        </button>
        <button
          type="button"
          onClick={() => setShowLines((v) => !v)}
          className="rounded-sm border border-black/20 px-5 py-3 font-semibold"
        >
          {showLines ? "Hide line items" : "Show line items"}
        </button>
      </div>

      {showLines ? (
        <div className="overflow-x-auto border border-black/10 bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-black/5">
              <tr>
                <th className="px-3 py-2">Item</th>
                <th className="px-3 py-2">Qty</th>
                <th className="px-3 py-2">Unit</th>
                <th className="px-3 py-2">Rate</th>
                <th className="px-3 py-2">Line</th>
              </tr>
            </thead>
            <tbody>
              {quote.line_items.map((line, index) => (
                <tr key={`${line.description}-${index}`} className="border-t border-black/10">
                  <td className="px-3 py-2">{line.description}</td>
                  <td className="px-3 py-2">{line.quantity}</td>
                  <td className="px-3 py-2">{line.unit}</td>
                  <td className="px-3 py-2">
                    {locked ? (
                      formatZar(line.unitPriceZar)
                    ) : (
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        defaultValue={line.unitPriceZar}
                        className="w-28 rounded-sm border border-black/20 px-2 py-1"
                        onBlur={(event) => {
                          const next = Number(event.target.value);
                          if (!Number.isFinite(next) || next === line.unitPriceZar) return;
                          void tweak({
                            line_index: index,
                            save_to_rate_card: saveToRateCard,
                            line: { unitPriceZar: next },
                          });
                        }}
                      />
                    )}
                  </td>
                  <td className="px-3 py-2 font-semibold">{formatZar(line.lineTotalZar)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {!locked ? (
        <div className="space-y-4 border border-black/10 bg-white p-5">
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={saveToRateCard}
              onChange={(e) => setSaveToRateCard(e.target.checked)}
            />
            Save price to Rate Card when I edit a rate
          </label>
          <label className="block text-sm font-semibold">
            Quick tweak
            <div className="mt-1 flex flex-col gap-2 sm:flex-row">
              <input
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                placeholder='e.g. change drywall to R420'
                className="flex-1 rounded-sm border border-black/20 px-3 py-2"
              />
              <button
                type="button"
                onClick={startVoiceTweak}
                className="rounded-sm border border-black/20 px-4 py-2 font-semibold"
              >
                {listening ? "Listening…" : "Speak tweak"}
              </button>
              <button
                type="button"
                disabled={busy || instruction.trim().length < 3}
                onClick={() => void tweak({ instruction, save_to_rate_card: saveToRateCard })}
                className="rounded-sm bg-black px-4 py-2 font-semibold text-white disabled:opacity-50"
              >
                Apply
              </button>
            </div>
          </label>
          {error ? <p className="text-sm text-red-700">{error}</p> : null}
          <button
            type="button"
            disabled={busy}
            onClick={() => void approve()}
            className="w-full rounded-sm bg-accent px-6 py-4 text-lg font-bold text-white disabled:opacity-50"
          >
            Review & Approve
          </button>
        </div>
      ) : (
        <p className="rounded-sm bg-green-50 p-4 font-semibold text-green-900">This quote is approved and locked.</p>
      )}
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={`border p-5 ${accent ? "border-accent bg-white" : "border-black/10 bg-white"}`}>
      <p className="text-sm font-semibold uppercase tracking-wide text-black/50">{label}</p>
      <p className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{value}</p>
    </div>
  );
}

type BrowserSpeechRecognition = {
  lang: string;
  start: () => void;
  onresult: ((event: { results: Array<Array<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
};
