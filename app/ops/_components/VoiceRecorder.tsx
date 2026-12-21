"use client";

import { useRef, useState } from "react";

export default function VoiceRecorder({ onUploaded }: { onUploaded: () => void }) {
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  async function uploadBlob(blob: Blob, filename: string) {
    setBusy(true);
    setMessage(null);
    try {
      const form = new FormData();
      form.append("audio", blob, filename);
      form.append("source", "web");
      const res = await fetch("/api/ops/voice", { method: "POST", body: form });
      const data = (await res.json()) as { error?: string; routing_status?: string };
      if (!res.ok) {
        setMessage(data.error || "Upload failed.");
        return;
      }
      setMessage(
        data.routing_status === "needs_tag"
          ? "Saved. Tag it to a job in the inbox."
          : "Saved and filed to a job."
      );
      onUploaded();
    } catch {
      setMessage("Upload failed.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleRecord() {
    setMessage(null);
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        await uploadBlob(blob, "site-note.webm");
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setMessage("Microphone permission is required to record in the browser.");
    }
  }

  return (
    <div className="rounded-sm border border-black/10 bg-white p-5">
      <h2 className="text-lg font-bold">Record or upload a site note</h2>
      <p className="mt-1 text-sm text-black/70">
        Speak naturally. The office will see it as soon as it files.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={toggleRecord}
          disabled={busy}
          className="rounded-sm bg-accent px-5 py-3 font-semibold text-white disabled:opacity-50"
        >
          {recording ? "Stop & send" : "Record now"}
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={busy || recording}
          className="rounded-sm border border-black/20 px-5 py-3 font-semibold disabled:opacity-50"
        >
          Upload audio
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="audio/webm,audio/wav,audio/mpeg,audio/mp4,audio/ogg,audio/aac,.webm,.wav,.mp3,.m4a,.ogg"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void uploadBlob(file, file.name);
            event.target.value = "";
          }}
        />
      </div>
      {message ? <p className="mt-3 text-sm">{message}</p> : null}
    </div>
  );
}
