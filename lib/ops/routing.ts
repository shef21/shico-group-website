import type { OpsJob } from "./types";

export type JobRouteResult =
  | { status: "auto_filed"; job: OpsJob; confidence: number }
  | { status: "needs_tag"; job: null; confidence: number };

const HIGH_CONFIDENCE = 0.82;
const AMBIGUOUS_GAP = 0.12;

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokens(value: string): string[] {
  return normalize(value)
    .split(" ")
    .filter((t) => t.length >= 3);
}

function uniqueScore(haystack: string, needles: string[]): number {
  if (!haystack || needles.length === 0) return 0;
  let hits = 0;
  for (const needle of needles) {
    if (haystack.includes(needle)) hits += 1;
  }
  return hits / needles.length;
}

export function scoreJobAgainstTranscript(job: OpsJob, transcript: string): number {
  const text = normalize(transcript);
  if (!text) return 0;

  const fields = [
    job.title,
    job.client_name,
    job.suburb_or_site,
    ...(job.aliases ?? []),
  ].filter(Boolean);

  let best = 0;
  for (const field of fields) {
    const n = normalize(field);
    if (!n) continue;
    if (text.includes(n) && n.length >= 4) {
      best = Math.max(best, n.length >= 8 ? 0.96 : 0.88);
    }
    const fieldTokens = tokens(field);
    best = Math.max(best, uniqueScore(text, fieldTokens) * 0.86);
  }
  return Math.round(best * 10000) / 10000;
}

export function routeVoiceNote(jobs: OpsJob[], transcript: string): JobRouteResult {
  if (!transcript.trim() || jobs.length === 0) {
    return { status: "needs_tag", job: null, confidence: 0 };
  }

  const scored = jobs
    .map((job) => ({ job, confidence: scoreJobAgainstTranscript(job, transcript) }))
    .sort((a, b) => b.confidence - a.confidence);

  const top = scored[0]!;
  const second = scored[1]?.confidence ?? 0;

  if (top.confidence >= HIGH_CONFIDENCE && top.confidence - second >= AMBIGUOUS_GAP) {
    return { status: "auto_filed", job: top.job, confidence: top.confidence };
  }

  return {
    status: "needs_tag",
    job: null,
    confidence: top.confidence,
  };
}
