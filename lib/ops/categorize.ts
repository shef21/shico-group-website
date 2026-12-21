import type { AlertSeverity, EntryCategory } from "./types";

export type SplitEntry = {
  category: EntryCategory;
  title: string;
  content: string;
};

export type VoiceSplit = {
  entries: SplitEntry[];
  alert: { message: string; severity: AlertSeverity } | null;
};

const VARIATION_RE =
  /\b(variation|snag|extra|add(?:itional)?|change order|client wants)\b/i;
const QUOTE_RE =
  /\b(quote|price|rate|m2|m²|square metre|rands?\b|zar)\b/i;
const SAFETY_RE =
  /\b(ppe|safety|scaffold|hard hat|induction|coida|medical|ohs)\b/i;
const METHOD_RE =
  /\b(methodology|method statement|sequence|tender)\b/i;
const ALERT_RE =
  /\b(urgent|shortage|short of|tomorrow|asap|tell the office|delivery|running out)\b/i;

function sentenceSplit(transcript: string): string[] {
  return transcript
    .split(/(?<=[.!?])\s+|(?<=, and )|(?:\n+)/)
    .map((s) => s.trim())
    .filter((s) => s.length > 8);
}

function classifySentence(sentence: string): EntryCategory {
  if (SAFETY_RE.test(sentence)) return "safety_file";
  if (METHOD_RE.test(sentence)) return "methodology";
  if (ALERT_RE.test(sentence)) return "team_alerts";
  if (VARIATION_RE.test(sentence)) return "variations";
  if (QUOTE_RE.test(sentence)) return "quotes";
  return "site_notes";
}

function titleFor(category: EntryCategory): string {
  switch (category) {
    case "variations":
      return "Variation / snag";
    case "team_alerts":
      return "Office alert";
    case "quotes":
      return "Quote request";
    case "methodology":
      return "Methodology note";
    case "safety_file":
      return "Safety file note";
    default:
      return "Site note";
  }
}

function alertSeverity(text: string): AlertSeverity {
  if (/\b(urgent|asap|tomorrow morning|running out)\b/i.test(text)) return "urgent";
  if (/\b(shortage|short of|delivery)\b/i.test(text)) return "warning";
  return "info";
}

export function splitTranscriptIntoTabs(transcript: string): VoiceSplit {
  const cleaned = transcript.trim();
  if (!cleaned) {
    return { entries: [], alert: null };
  }

  const sentences = sentenceSplit(cleaned);
  const chunks = sentences.length > 0 ? sentences : [cleaned];
  const grouped = new Map<EntryCategory, string[]>();

  for (const sentence of chunks) {
    const category = classifySentence(sentence);
    const list = grouped.get(category) ?? [];
    list.push(sentence);
    grouped.set(category, list);
  }

  const entries: SplitEntry[] = [];
  for (const [category, parts] of grouped) {
    entries.push({
      category,
      title: titleFor(category),
      content: parts.join(" "),
    });
  }

  const alertParts = grouped.get("team_alerts") ?? [];
  const alertText = alertParts.join(" ");
  const alert =
    alertParts.length > 0
      ? { message: alertText.slice(0, 2000), severity: alertSeverity(alertText) }
      : ALERT_RE.test(cleaned)
        ? {
            message: cleaned.slice(0, 2000),
            severity: alertSeverity(cleaned),
          }
        : null;

  return { entries, alert };
}
