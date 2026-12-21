"use client";

import { useState } from "react";
import Link from "next/link";
import { METHODOLOGY_PDF_FILENAME, SAFETY_FILE_PDF_FILENAME } from "@/lib/ops/constants";
import type { EntryCategory, OpsAlert, OpsDocument, OpsJobEntry, OpsQuote } from "@/lib/ops/types";
import { formatZar } from "@/lib/ops/pricing";

const TABS: Array<{ id: EntryCategory | "quotes_tab"; label: string; phase?: string }> = [
  { id: "site_notes", label: "Site Notes" },
  { id: "variations", label: "Variations & Snags" },
  { id: "team_alerts", label: "Live Team Alerts" },
  { id: "quotes", label: "Quotes & Pricing" },
  { id: "methodology", label: "Methodology & Tender Docs" },
  { id: "safety_file", label: "Safety File" },
];

export default function JobFolderTabs({
  jobId,
  entries,
  quotes,
  alerts,
  documents = [],
}: {
  jobId: string;
  entries: OpsJobEntry[];
  quotes: OpsQuote[];
  alerts: OpsAlert[];
  documents?: OpsDocument[];
}) {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("site_notes");
  const current = TABS.find((t) => t.id === tab);

  return (
    <div>
      <div className="flex flex-wrap gap-2" role="tablist">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`rounded-sm px-3 py-2 text-sm font-semibold ${
              tab === item.id ? "bg-black text-white" : "border border-black/20 bg-white"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {current?.phase ? (
        <p className="mt-4 rounded-sm border border-black/10 bg-white p-3 text-sm text-black/70">
          {current.phase} generator is scaffolded here. Notes already file into this tab.
        </p>
      ) : null}

      {tab === "methodology" ? (
        <ul className="mt-4 space-y-3">
          {documents.filter((d) => d.original_filename === METHODOLOGY_PDF_FILENAME).length === 0 ? (
            <li className="text-sm text-black/60">
              Use Generate Methodology PDF at the top of this page.
            </li>
          ) : null}
          {documents
            .filter((d) => d.original_filename === METHODOLOGY_PDF_FILENAME)
            .map((doc) => (
              <li key={doc.id} className="border border-black/10 bg-white p-4">
                <p className="font-semibold">{doc.original_filename}</p>
                <a
                  href={`/api/ops/jobs/${jobId}/documents/${doc.id}/download`}
                  className="mt-2 inline-block font-semibold text-accent"
                >
                  Download PDF
                </a>
              </li>
            ))}
        </ul>
      ) : null}

      {tab === "safety_file" ? (
        <ul className="mt-4 space-y-3">
          {documents.filter((d) => d.original_filename === SAFETY_FILE_PDF_FILENAME).length === 0 ? (
            <li className="text-sm text-black/60">
              Use Generate Safety File PDF at the top of this page.
            </li>
          ) : null}
          {documents
            .filter((d) => d.original_filename === SAFETY_FILE_PDF_FILENAME)
            .map((doc) => (
              <li key={doc.id} className="border border-black/10 bg-white p-4">
                <p className="font-semibold">{doc.original_filename}</p>
                <a
                  href={`/api/ops/jobs/${jobId}/safety-file`}
                  className="mt-2 inline-block font-semibold text-accent"
                >
                  Download Safety File
                </a>
              </li>
            ))}
        </ul>
      ) : null}

      {tab === "team_alerts" ? (
        <ul className="mt-4 space-y-3">
          {alerts.length === 0 ? <li className="text-sm text-black/60">No alerts on this job.</li> : null}
          {alerts.map((alert) => (
            <li key={alert.id} className="border border-black/10 bg-white p-4">
              <p className="text-xs font-semibold uppercase">{alert.severity}</p>
              <p className="mt-1">{alert.message}</p>
            </li>
          ))}
        </ul>
      ) : null}

      {tab === "quotes" ? (
        <div className="mt-4 space-y-4">
          <GenerateQuoteForm jobId={jobId} />
          <ul className="space-y-3">
            {quotes.filter((q) => q.doc_type === "quote").length === 0 ? (
              <li className="text-sm text-black/60">No quotes yet.</li>
            ) : null}
            {quotes
              .filter((q) => q.doc_type === "quote")
              .map((quote) => (
              <li key={quote.id} className="border border-black/10 bg-white p-4">
                <p className="text-sm uppercase tracking-wide">{quote.status}</p>
                <p className="mt-1 text-2xl font-bold">{formatZar(Number(quote.total_zar))}</p>
                <p className="text-sm text-black/60">incl. 15% VAT</p>
                <Link href={`/ops/review/${quote.id}`} className="mt-3 inline-block font-semibold text-accent">
                  Open dad-friendly reviewer
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {tab !== "team_alerts" && tab !== "quotes" && tab !== "methodology" && tab !== "safety_file" ? (
        <ul className="mt-4 space-y-3">
          {entries.filter((e) => e.category === tab).length === 0 ? (
            <li className="text-sm text-black/60">Nothing filed here yet.</li>
          ) : null}
          {entries
            .filter((e) => e.category === tab)
            .map((entry) => (
              <li key={entry.id} className="border border-black/10 bg-white p-4">
                <p className="font-semibold">{entry.title}</p>
                <p className="mt-2 whitespace-pre-wrap text-black/80">{entry.content}</p>
              </li>
            ))}
        </ul>
      ) : null}
    </div>
  );
}

function GenerateQuoteForm({ jobId }: { jobId: string }) {
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/ops/quotes/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ job_id: jobId, notes, markup_pct: 0 }),
      });
      const data = (await res.json()) as { error?: string; quote?: { id: string } };
      if (!res.ok || !data.quote) {
        setError(data.error || "Could not generate quote.");
        return;
      }
      window.location.assign(`/ops/review/${data.quote.id}`);
    } catch {
      setError("Could not generate quote.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="border border-black/10 bg-white p-4">
      <label className="block text-sm font-semibold">
        Quote from notes
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={4}
          className="mt-1 w-full rounded-sm border border-black/20 px-3 py-2"
          placeholder="e.g. Extra 20 m² dry-wall partition at our standard rate."
        />
      </label>
      {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}
      <button
        type="button"
        onClick={() => void generate()}
        disabled={busy || notes.trim().length < 8}
        className="mt-3 rounded-sm bg-accent px-5 py-2.5 font-semibold text-white disabled:opacity-50"
      >
        {busy ? "Building draft…" : "Draft quote"}
      </button>
    </div>
  );
}
