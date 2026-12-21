"use client";

import { useState } from "react";
import type { OpsJob, OpsVoiceNote } from "@/lib/ops/types";

export default function NeedsTagInbox({
  inbox,
  jobs,
  onAssigned,
}: {
  inbox: OpsVoiceNote[];
  jobs: OpsJob[];
  onAssigned: () => void;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function assign(noteId: string, jobId: string) {
    setBusyId(noteId);
    setError(null);
    try {
      const res = await fetch(`/api/ops/voice-notes/${noteId}/assign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ job_id: jobId }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not assign.");
        return;
      }
      onAssigned();
    } catch {
      setError("Could not assign.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="rounded-sm border border-black/10 bg-white p-5">
      <h2 className="text-lg font-bold">Needs job tag</h2>
      <p className="mt-1 text-sm text-black/70">
        Ambiguous recordings wait here. One tap files them into the right job.
      </p>
      {error ? (
        <p className="mt-3 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}
      {inbox.length === 0 ? (
        <p className="mt-4 text-sm text-black/60">Inbox is clear.</p>
      ) : (
        <ul className="mt-4 space-y-4">
          {inbox.map((note) => (
            <li key={note.id} className="border border-black/10 p-4">
              <p className="text-sm text-black/50">
                {new Date(note.created_at).toLocaleString("en-ZA")} · {note.source}
              </p>
              <p className="mt-2 text-base">{note.transcript || "No transcript yet."}</p>
              <label className="mt-3 block text-sm font-semibold">
                Assign to job
                <select
                  className="mt-1 w-full rounded-sm border border-black/20 px-3 py-2"
                  defaultValue=""
                  disabled={busyId === note.id || jobs.length === 0}
                  onChange={(event) => {
                    if (event.target.value) void assign(note.id, event.target.value);
                  }}
                >
                  <option value="">Choose job…</option>
                  {jobs.map((job) => (
                    <option key={job.id} value={job.id}>
                      {job.title} — {job.client_name} ({job.suburb_or_site})
                    </option>
                  ))}
                </select>
              </label>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
