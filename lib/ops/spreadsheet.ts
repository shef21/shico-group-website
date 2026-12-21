/**
 * Neutralize Excel/CSV formula injection. Never evaluate cells.
 * Leading = + @ and non-numeric - are prefixed with a quote.
 */
export function looksLikeFormula(value: string): boolean {
  const t = value.replace(/^\uFEFF/, "");
  if (/^[=+@]/.test(t)) return true;
  if (/^[\t\r]/.test(t)) return true;
  if (t.startsWith("|")) return true;
  if (/^-(?![0-9.])/.test(t)) return true;
  return false;
}

export function sanitizeSpreadsheetCell(value: unknown): string {
  if (value == null) return "";
  const raw = String(value).replace(/\0/g, "").replace(/^\uFEFF/, "");
  if (!raw) return "";
  if (looksLikeFormula(raw)) return `'${raw}`;
  return raw;
}

export function parseNumericCell(value: unknown): number | null {
  const sanitized = sanitizeSpreadsheetCell(value);
  const raw = sanitized.startsWith("'") ? sanitized.slice(1) : sanitized;
  if (looksLikeFormula(raw)) return null;
  const cleaned = raw.replace(/,/g, "").replace(/R\s*/gi, "").trim();
  if (!cleaned) return null;
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

export type CsvRow = string[];

export function parseCsv(text: string, maxRows = 500): CsvRow[] {
  const source = text.replace(/^\uFEFF/, "");
  const rows: CsvRow[] = [];
  let cell = "";
  let row: string[] = [];
  let inQuotes = false;

  const pushCell = () => {
    row.push(sanitizeSpreadsheetCell(cell));
    cell = "";
  };
  const pushRow = () => {
    if (row.some((c) => c.length > 0)) {
      rows.push(row);
    }
    row = [];
  };

  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (source[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
      continue;
    }
    if (ch === ",") {
      pushCell();
      continue;
    }
    if (ch === "\n") {
      pushCell();
      pushRow();
      if (rows.length >= maxRows) break;
      continue;
    }
    if (ch === "\r") continue;
    cell += ch;
  }
  if (cell.length || row.length) {
    pushCell();
    pushRow();
  }
  return rows;
}

export function csvRowsToText(rows: CsvRow[]): string {
  return rows.map((row) => row.join(" | ")).join("\n");
}
