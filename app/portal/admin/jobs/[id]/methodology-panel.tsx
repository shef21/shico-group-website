"use client";

import { useState } from "react";
import { createMethodologySignedUrl, ingestMethodology } from "@/app/portal/admin/methodology-actions";
import { publishJob, saveStages } from "@/app/portal/admin/stage-actions";
import { createClient } from "@/lib/supabase/client";
import {
  MAX_METHODOLOGY_BYTES,
  METHODOLOGY_BUCKET,
  methodologyObjectPath,
  sanitizeMethodologyFilename,
} from "@/lib/portal/methodology-file";
import type { ProposedStage } from "@/lib/portal/mock-parse";

type EditorStage = ProposedStage & { localId: string };

type MethodologyPanelProps = {
  jobId: string;
  status: string;
  filename: string | null;
  hasFile: boolean;
  stages: ProposedStage[];
};

function newLocalId() {
  return crypto.randomUUID();
}

function withLocalIds(stages: ProposedStage[]): EditorStage[] {
  return stages.map((stage) => ({ ...stage, localId: newLocalId() }));
}

function emptyStage(): EditorStage {
  return {
    localId: newLocalId(),
    name: "",
    description: "",
    estimated_duration: null,
    is_hold_point: false,
    hold_point_notes: null,
  };
}

export default function MethodologyPanel({
  jobId,
  status,
  filename,
  hasFile,
  stages,
}: MethodologyPanelProps) {
  const [editorStages, setEditorStages] = useState<EditorStage[]>(() => withLocalIds(stages));
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const isDraft = status === "draft";
  const canPublish = isDraft && stages.length > 0;

  async function onFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) {
      return;
    }

    setMessage(null);
    setNotice(null);

    const lower = file.name.toLowerCase();
    const isPdf = lower.endsWith(".pdf") || file.type === "application/pdf";

    if (!isPdf || file.size > MAX_METHODOLOGY_BYTES) {
      setMessage("Could not process the file.");
      return;
    }

    setBusy(true);

    try {
      const supabase = createClient();
      const objectId = crypto.randomUUID();
      const path = methodologyObjectPath(jobId, objectId);
      const { error: uploadError } = await supabase.storage.from(METHODOLOGY_BUCKET).upload(path, file, {
        cacheControl: "0",
        upsert: false,
        contentType: "application/pdf",
      });

      if (uploadError) {
        setMessage("Could not process the file.");
        return;
      }

      const result = await ingestMethodology({
        job_id: jobId,
        path,
        filename: sanitizeMethodologyFilename(file.name),
      });

      if (!result.ok) {
        await supabase.storage.from(METHODOLOGY_BUCKET).remove([path]);
        setMessage("Could not process the file.");
        return;
      }

      setNotice(result.notice);
      setEditorStages(withLocalIds(result.stages));
      setMessage("File recorded. Review the proposed stages, then save.");
    } catch {
      setMessage("Could not process the file.");
    } finally {
      setBusy(false);
    }
  }

  async function onOpenFile() {
    setMessage(null);
    setBusy(true);

    try {
      const result = await createMethodologySignedUrl(jobId);

      if (!result.ok) {
        setMessage("Could not open the file.");
        return;
      }

      window.open(result.url, "_blank", "noopener,noreferrer");
    } catch {
      setMessage("Could not open the file.");
    } finally {
      setBusy(false);
    }
  }

  async function onSave(event: React.FormEvent) {
    event.preventDefault();

    if (!isDraft) {
      setMessage("Stages can only be saved while the job is a draft.");
      return;
    }

    setBusy(true);
    setMessage(null);

    try {
      await saveStages({
        job_id: jobId,
        stages: editorStages.map(({ name, description, estimated_duration, is_hold_point, hold_point_notes }) => ({
          name,
          description: description || undefined,
          estimated_duration: estimated_duration || undefined,
          is_hold_point,
          hold_point_notes: hold_point_notes || undefined,
        })),
      });
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "digest" in error &&
        String((error as { digest?: unknown }).digest).startsWith("NEXT_REDIRECT")
      ) {
        throw error;
      }

      setBusy(false);
      setMessage("Could not save the stages.");
    }
  }

  function updateStage(localId: string, patch: Partial<EditorStage>) {
    setEditorStages((current) =>
      current.map((stage) => (stage.localId === localId ? { ...stage, ...patch } : stage)),
    );
  }

  function moveStage(index: number, direction: -1 | 1) {
    const next = index + direction;

    if (next < 0 || next >= editorStages.length) {
      return;
    }

    setEditorStages((current) => {
      const copy = current.slice();
      const [row] = copy.splice(index, 1);
      copy.splice(next, 0, row);
      return copy;
    });
  }

  return (
    <div className="space-y-10">
      <section>
        <h2 className="mb-3 text-xl font-semibold tracking-tight">Methodology</h2>
        <p className="mb-4 text-sm text-black/70">
          PDF only, up to 10 MB. The file goes to private storage. The server checks the type,
          extracts text, and returns a mock stage proposal.
        </p>
        {filename || hasFile ? (
          <p className="mb-4 text-sm text-black/70">
            Attached{filename ? `: ${filename}` : ""}.
          </p>
        ) : (
          <p className="mb-4 text-sm text-black/70">No file attached yet.</p>
        )}
        <div className="flex flex-wrap gap-3">
          <label className="inline-flex cursor-pointer items-center justify-center rounded-sm bg-accent px-6 py-3 text-base font-semibold text-white hover:opacity-90">
            <input
              type="file"
              accept=".pdf,application/pdf"
              className="sr-only"
              disabled={busy}
              onChange={onFileChange}
            />
            Upload file
          </label>
          {hasFile ? (
            <button
              type="button"
              onClick={onOpenFile}
              disabled={busy}
              className="inline-flex items-center justify-center rounded-sm border border-black/15 px-6 py-3 text-base font-semibold hover:bg-black/[0.03]"
            >
              Open file
            </button>
          ) : null}
        </div>
      </section>

      {notice ? (
        <p className="border border-black/10 bg-black/[0.03] px-4 py-3 text-sm" role="status">
          {notice}
        </p>
      ) : null}

      {message ? (
        <p className="border border-black/10 bg-black/[0.03] px-4 py-3 text-sm" role="status">
          {message}
        </p>
      ) : null}

      <form onSubmit={onSave} className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-xl font-semibold tracking-tight">Stages</h2>
          <button
            type="button"
            onClick={() => setEditorStages((current) => [...current, emptyStage()])}
            disabled={!isDraft || busy || editorStages.length >= 40}
            className="text-sm font-medium text-accent hover:opacity-80"
          >
            Add stage
          </button>
        </div>

        {editorStages.length === 0 ? (
          <p className="text-sm text-black/70">No stages yet. Add stages or upload a file.</p>
        ) : (
          <ol className="space-y-6">
            {editorStages.map((stage, index) => (
              <li key={stage.localId} className="border border-black/10 p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm text-black/60">Stage {index + 1}</p>
                  <div className="flex gap-3 text-sm">
                    <button type="button" onClick={() => moveStage(index, -1)} disabled={!isDraft || busy || index === 0}>
                      Up
                    </button>
                    <button
                      type="button"
                      onClick={() => moveStage(index, 1)}
                      disabled={!isDraft || busy || index === editorStages.length - 1}
                    >
                      Down
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setEditorStages((current) => current.filter((row) => row.localId !== stage.localId))
                      }
                      disabled={!isDraft || busy}
                    >
                      Delete
                    </button>
                  </div>
                </div>
                <label className="mb-2 block text-sm font-medium" htmlFor={`name-${stage.localId}`}>
                  Name
                </label>
                <input
                  id={`name-${stage.localId}`}
                  value={stage.name}
                  onChange={(event) => updateStage(stage.localId, { name: event.target.value })}
                  required
                  readOnly={!isDraft}
                  maxLength={120}
                  className="mb-4 w-full border border-black/15 bg-white px-3 py-2.5 text-base outline-none ring-accent focus:ring-2"
                />
                <label className="mb-2 block text-sm font-medium" htmlFor={`description-${stage.localId}`}>
                  Description (optional)
                </label>
                <textarea
                  id={`description-${stage.localId}`}
                  value={stage.description}
                  onChange={(event) => updateStage(stage.localId, { description: event.target.value })}
                  readOnly={!isDraft}
                  maxLength={2000}
                  rows={3}
                  className="mb-4 w-full border border-black/15 bg-white px-3 py-2.5 text-base outline-none ring-accent focus:ring-2"
                />
                <label className="mb-2 block text-sm font-medium" htmlFor={`duration-${stage.localId}`}>
                  Estimated duration (optional)
                </label>
                <input
                  id={`duration-${stage.localId}`}
                  value={stage.estimated_duration ?? ""}
                  onChange={(event) =>
                    updateStage(stage.localId, {
                      estimated_duration: event.target.value || null,
                    })
                  }
                  readOnly={!isDraft}
                  maxLength={80}
                  className="mb-4 w-full border border-black/15 bg-white px-3 py-2.5 text-base outline-none ring-accent focus:ring-2"
                />
                <label className="mb-4 flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={stage.is_hold_point}
                    onChange={(event) => updateStage(stage.localId, { is_hold_point: event.target.checked })}
                    disabled={!isDraft}
                  />
                  Hold point
                </label>
                {stage.is_hold_point ? (
                  <>
                    <label className="mb-2 block text-sm font-medium" htmlFor={`hold-${stage.localId}`}>
                      Hold-point notes (optional)
                    </label>
                    <input
                      id={`hold-${stage.localId}`}
                      value={stage.hold_point_notes ?? ""}
                      onChange={(event) =>
                        updateStage(stage.localId, {
                          hold_point_notes: event.target.value || null,
                        })
                      }
                      readOnly={!isDraft}
                      maxLength={500}
                      className="w-full border border-black/15 bg-white px-3 py-2.5 text-base outline-none ring-accent focus:ring-2"
                    />
                  </>
                ) : null}
              </li>
            ))}
          </ol>
        )}

        <button
          type="submit"
          disabled={!isDraft || busy}
          className="inline-flex items-center justify-center rounded-sm bg-accent px-8 py-3 text-base font-semibold text-white hover:opacity-90 disabled:opacity-40"
        >
          Save stages
        </button>
        <p className="text-sm text-black/60">
          {isDraft
            ? "Saving keeps the job as a draft. Publish is the only way to make it active."
            : "Stages can only be saved while the job is a draft."}
        </p>
      </form>

      {status === "draft" ? (
        <form action={publishJob} className="space-y-3">
          <input type="hidden" name="job_id" value={jobId} />
          <button
            type="submit"
            disabled={!canPublish || busy}
            className="inline-flex items-center justify-center rounded-sm border border-black/15 px-8 py-3 text-base font-semibold hover:bg-black/[0.03] disabled:opacity-40"
          >
            Publish job
          </button>
          <p className="text-sm text-black/60">
            Publish makes the job visible to the linked client. Save stages first.
          </p>
        </form>
      ) : (
        <p className="text-sm text-black/70">This job is {status}.</p>
      )}
    </div>
  );
}
