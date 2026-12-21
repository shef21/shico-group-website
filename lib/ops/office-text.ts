import { unzipSync, strFromU8 } from "fflate";
import { parseCsv, sanitizeSpreadsheetCell } from "./spreadsheet";

function decodeXmlEntities(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

export function extractDocxText(bytes: Uint8Array, maxChars = 80_000): string {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes);
  } catch {
    return "";
  }
  const xmlBytes = files["word/document.xml"];
  if (!xmlBytes) return "";
  const xml = strFromU8(xmlBytes);
  const withBreaks = xml
    .replace(/<\/w:p>/g, "\n")
    .replace(/<w:tab\/>/g, "\t")
    .replace(/<w:br[^/]*\/>/g, "\n");
  const text = decodeXmlEntities(withBreaks.replace(/<[^>]+>/g, " "))
    .replace(/[ \t]+\n/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
  return text.slice(0, maxChars);
}

function parseSharedStrings(xml: string): string[] {
  const out: string[] = [];
  const siRe = /<si[\s\S]*?<\/si>/g;
  let match: RegExpExecArray | null;
  while ((match = siRe.exec(xml))) {
    const texts: string[] = [];
    const tRe = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
    let t: RegExpExecArray | null;
    while ((t = tRe.exec(match[0]))) {
      texts.push(decodeXmlEntities(t[1] ?? ""));
    }
    out.push(sanitizeSpreadsheetCell(texts.join("")));
  }
  return out;
}

function columnIndex(ref: string): number {
  const letters = ref.replace(/[0-9]/g, "");
  let n = 0;
  for (let i = 0; i < letters.length; i += 1) {
    n = n * 26 + (letters.charCodeAt(i)! - 64);
  }
  return Math.max(0, n - 1);
}

export function extractXlsxText(bytes: Uint8Array, maxChars = 80_000): string {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes);
  } catch {
    return "";
  }
  const sharedXml = files["xl/sharedStrings.xml"];
  const shared = sharedXml ? parseSharedStrings(strFromU8(sharedXml)) : [];

  const lines: string[] = [];
  const sheetNames = Object.keys(files)
    .filter((name) => /^xl\/worksheets\/sheet\d+\.xml$/.test(name))
    .sort();

  for (const name of sheetNames) {
    const xml = strFromU8(files[name]!);
    const rowRe = /<row[^>]*>([\s\S]*?)<\/row>/g;
    let rowMatch: RegExpExecArray | null;
    while ((rowMatch = rowRe.exec(xml))) {
      const cells: string[] = [];
      const cellRe = /<c([^>]*)>([\s\S]*?)<\/c>/g;
      let cellMatch: RegExpExecArray | null;
      while ((cellMatch = cellRe.exec(rowMatch[1] ?? ""))) {
        const attrs = cellMatch[1] ?? "";
        const body = cellMatch[2] ?? "";
        const refMatch = attrs.match(/r="([A-Z]+[0-9]+)"/);
        const idx = refMatch ? columnIndex(refMatch[1]!) : cells.length;
        const isShared = /\st="s"/.test(` ${attrs}`);
        const vMatch = body.match(/<v>([\s\S]*?)<\/v>/);
        const inline = body.match(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/);
        let value = "";
        if (isShared && vMatch) {
          const sharedIndex = Number(vMatch[1]);
          value = Number.isFinite(sharedIndex) ? shared[sharedIndex] ?? "" : "";
        } else if (inline) {
          value = sanitizeSpreadsheetCell(decodeXmlEntities(inline[1] ?? ""));
        } else if (vMatch) {
          value = sanitizeSpreadsheetCell(vMatch[1] ?? "");
        }
        cells[idx] = value;
      }
      if (cells.some((c) => c && c.length)) {
        lines.push(cells.map((c) => c ?? "").join(" | "));
      }
      if (lines.join("\n").length > maxChars) break;
    }
  }

  return lines.join("\n").slice(0, maxChars);
}

export function extractPlainOrCsvText(bytes: Uint8Array, kind: "csv" | "txt"): string {
  const text = Buffer.from(bytes).toString("utf8").replace(/\0/g, "");
  if (kind === "csv") {
    return parseCsv(text)
      .map((row) => row.join(" | "))
      .join("\n")
      .slice(0, 80_000);
  }
  return text.slice(0, 80_000);
}
