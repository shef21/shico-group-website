"use client";

import { FormEvent, useState } from "react";

export default function CreateJobForm({ onCreated }: { onCreated: () => void }) {
  const [title, setTitle] = useState("");
  const [clientName, setClientName] = useState("");
  const [suburb, setSuburb] = useState("");
  const [aliases, setAliases] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/ops/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          client_name: clientName,
          suburb_or_site: suburb,
          aliases: aliases
            .split(",")
            .map((a) => a.trim())
            .filter(Boolean),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not create job.");
        return;
      }
      setTitle("");
      setClientName("");
      setSuburb("");
      setAliases("");
      onCreated();
    } catch {
      setError("Could not create job.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="rounded-sm border border-black/10 bg-white p-5">
      <h2 className="text-lg font-bold">New job folder</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <input
          required
          placeholder="Job title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="rounded-sm border border-black/20 px-3 py-2"
        />
        <input
          required
          placeholder="Client name"
          value={clientName}
          onChange={(e) => setClientName(e.target.value)}
          className="rounded-sm border border-black/20 px-3 py-2"
        />
        <input
          required
          placeholder="Suburb or site"
          value={suburb}
          onChange={(e) => setSuburb(e.target.value)}
          className="rounded-sm border border-black/20 px-3 py-2"
        />
        <input
          placeholder="Nicknames, comma separated"
          value={aliases}
          onChange={(e) => setAliases(e.target.value)}
          className="rounded-sm border border-black/20 px-3 py-2"
        />
      </div>
      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
      <button
        type="submit"
        disabled={busy}
        className="mt-4 rounded-sm bg-black px-5 py-2.5 font-semibold text-white disabled:opacity-50"
      >
        {busy ? "Saving…" : "Create job"}
      </button>
    </form>
  );
}
