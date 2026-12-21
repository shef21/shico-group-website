"use client";

import { useMemo, useState } from "react";
import { METHODOLOGY_PDF_FILENAME, SAFETY_FILE_PDF_FILENAME } from "@/lib/ops/constants";
import type { ComputedQuoteLine, OpsDocument, OpsQuote } from "@/lib/ops/types";
import { formatZar } from "@/lib/ops/pricing";

export default function JobScanPanel({
  jobId,
  initialQuote,
  initialDocuments,
}: {
  jobId: string;
  initialQuote: OpsQuote | null;
  initialDocuments: OpsDocument[];
}) {
  const [quote, setQuote] = useState<OpsQuote | null>(initialQuote);
  const [documents, setDocuments] = useState(initialDocuments);
  const [showLines, setShowLines] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const [speechHint, setSpeechHint] = useState<string | null>(null);

  const cost = useMemo(() => {
    if (!quote) return 0;
    return Number(quote.materials_zar) + Number(quote.labour_zar);
  }, [quote]);
  const total = quote ? Number(quote.total_zar) : 0;
  const margin = quote ? Number(quote.markup_pct) : 0;
  const hasMethodology = documents.some((d) => d.original_filename === METHODOLOGY_PDF_FILENAME);
  const hasSafetyFile = documents.some((d) => d.original_filename === SAFETY_FILE_PDF_FILENAME);

  async function uploadFile(file: File) {
    setBusy(true);
    setError(null);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch(`/api/ops/jobs/${jobId}/documents`, {
        method: "POST",
        body,
      });
      const data = (await res.json()) as {
        error?: string;
        document?: OpsDocument;
        quote?: OpsQuote | null;
      };
      if (!res.ok) {
        setError(data.error || "Could not scan that file.");
        return;
      }
      if (data.document) {
        setDocuments((prev) => [data.document!, ...prev]);
      }
      if (data.quote) setQuote(data.quote);
    } catch {
      setError("Could not scan that file.");
    } finally {
      setBusy(false);
    }
  }

  function speak() {
    const text = quote?.voice_summary_text;
    if (!text) {
      setSpeechHint("Scan a BOQ first — then this reads the three numbers out loud.");
      return;
    }
    if (typeof window === "undefined" || !window.speechSynthesis) {
      setSpeechHint(text);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1;
    window.speechSynthesis.speak(utterance);
    setSpeechHint(null);
  }

  async function generateSafetyFile() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/ops/jobs/${jobId}/safety-file`, { method: "POST" });
      const data = (await res.json()) as { error?: string; document?: OpsDocument };
      if (!res.ok) {
        setError(data.error || "Could not generate safety file PDF.");
        return;
      }
      if (data.document) setDocuments((prev) => [data.document!, ...prev]);
    } catch {
      setError("Could not generate safety file PDF.");
    } finally {
      setBusy(false);
    }
  }

  async function generateMethodology() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/ops/jobs/${jobId}/methodology`, { method: "POST" });
      const data = (await res.json()) as { error?: string; document?: OpsDocument };
      if (!res.ok) {
        setError(data.error || "Could not generate methodology PDF.");
        return;
      }
      if (data.document) setDocuments((prev) => [data.document!, ...prev]);
    } catch {
      setError("Could not generate methodology PDF.");
    } finally {
      setBusy(false);
    }
  }

  async function saveRate(index: number, nextPrice: number, line: ComputedQuoteLine) {
    if (!quote || quote.status === "approved") return;
    if (!Number.isFinite(nextPrice) || nextPrice === line.unitPriceZar) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/ops/quotes/${quote.id}/tweak`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          line_index: index,
          save_to_rate_card: true,
          line: { unitPriceZar: nextPrice },
        }),
      });
      const data = (await res.json()) as { error?: string; quote?: OpsQuote };
      if (!res.ok || !data.quote) {
        setError(data.error || "Could not update rate.");
        return;
      }
      setQuote(data.quote);
    } catch {
      setError("Could not update rate.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-6 border border-black/10 bg-white p-5 sm:p-6">
      <label
        className={`flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-sm border-2 border-dashed px-4 py-8 text-center ${
          drag ? "border-accent bg-orange-50" : "border-black/20 bg-neutral-50"
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          const file = e.dataTransfer.files[0];
          if (file) void uploadFile(file);
        }}
      >
        <input
          type="file"
          className="sr-only"
          accept=".pdf,.csv,.txt,.docx,.xlsx,.jpg,.jpeg,.png,.webp,application/pdf,text/csv,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void uploadFile(file);
            e.target.value = "";
          }}
        />
        <span className="text-2xl font-bold tracking-tight sm:text-3xl">
          {busy ? "Scanning…" : "Drop BOQ / tender here"}
        </span>
        <span className="mt-2 text-base text-black/60">or tap to upload PDF, Excel, Word, CSV</span>
      </label>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Total incl. VAT" value={quote ? formatZar(total) : "—"} accent />
        <Stat label="Est. cost" value={quote ? formatZar(cost) : "—"} />
        <Stat label="Margin" value={quote ? `${margin.toFixed(1)}%` : "—"} />
      </div>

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
          disabled={!quote}
          className="rounded-sm border border-black/20 px-5 py-3 font-semibold disabled:opacity-40"
        >
          {showLines ? "Hide line items" : "Show line items"}
        </button>
        <button
          type="button"
          onClick={() => void generateMethodology()}
          disabled={busy}
          className="rounded-sm bg-accent px-5 py-3 font-semibold text-white disabled:opacity-50"
        >
          Generate Methodology PDF
        </button>
        {hasMethodology ? (
          <a
            href={`/api/ops/jobs/${jobId}/methodology`}
            className="rounded-sm border border-black/20 px-5 py-3 font-semibold"
          >
            Download PDF
          </a>
        ) : null}
        <button
          type="button"
          onClick={() => void generateSafetyFile()}
          disabled={busy}
          className="rounded-sm bg-accent px-5 py-3 font-semibold text-white disabled:opacity-50"
        >
          Generate Safety File PDF
        </button>
        {hasSafetyFile ? (
          <a
            href={`/api/ops/jobs/${jobId}/safety-file`}
            className="rounded-sm border border-black/20 px-5 py-3 font-semibold"
          >
            Download Safety File
          </a>
        ) : null}
      </div>

      {speechHint ? (
        <p className="rounded-sm bg-black/5 p-3 text-sm">{speechHint}</p>
      ) : null}
      {error ? <p className="text-sm text-red-700">{error}</p> : null}

      {showLines && quote ? (
        <div className="overflow-x-auto border border-black/10">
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
                    {quote.status === "approved" ? (
                      formatZar(line.unitPriceZar)
                    ) : (
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        defaultValue={line.unitPriceZar}
                        className="w-28 rounded-sm border border-black/20 px-2 py-1"
                        onBlur={(event) => {
                          void saveRate(index, Number(event.target.value), line);
                        }}
                      />
                    )}
                  </td>
                  <td className="px-3 py-2 font-semibold">{formatZar(line.lineTotalZar)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="px-3 py-2 text-xs text-black/50">
            Editing a rate quietly updates the rate card for next time.
          </p>
        </div>
      ) : null}
    </section>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={`border p-4 sm:p-5 ${accent ? "border-accent bg-white" : "border-black/10 bg-white"}`}>
      <p className="text-sm font-semibold uppercase tracking-wide text-black/50">{label}</p>
      <p className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{value}</p>
    </div>
  );
}
