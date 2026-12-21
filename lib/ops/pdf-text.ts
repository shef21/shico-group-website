import { inflateRawSync, inflateSync } from "node:zlib";

function decodePdfLiteral(inner: string): string {
  return inner
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "\r")
    .replace(/\\t/g, "\t")
    .replace(/\\\(/g, "(")
    .replace(/\\\)/g, ")")
    .replace(/\\\\/g, "\\")
    .replace(/\\([0-7]{1,3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)));
}

function decodePdfHex(hex: string): string {
  const clean = hex.replace(/\s+/g, "");
  const padded = clean.length % 2 === 1 ? `${clean}0` : clean;
  const chars: string[] = [];
  for (let i = 0; i < padded.length; i += 2) {
    const code = parseInt(padded.slice(i, i + 2), 16);
    if (Number.isFinite(code) && code >= 32 && code < 127) {
      chars.push(String.fromCharCode(code));
    } else if (code === 10 || code === 13 || code === 9) {
      chars.push(" ");
    }
  }
  return chars.join("");
}

function collectPdfStrings(content: string, into: string[]): void {
  const literal = /\((?:\\.|[^\\)])*\)\s*Tj/g;
  let match: RegExpExecArray | null;
  while ((match = literal.exec(content))) {
    const inner = match[0].replace(/\)\s*Tj$/, "").slice(1);
    const text = decodePdfLiteral(inner).trim();
    if (text) into.push(text);
  }

  const hex = /<([0-9A-Fa-f\s]+)>\s*Tj/g;
  while ((match = hex.exec(content))) {
    const text = decodePdfHex(match[1] ?? "").trim();
    if (text) into.push(text);
  }

  const arrayOp = /\[([\s\S]*?)\]\s*TJ/g;
  while ((match = arrayOp.exec(content))) {
    const body = match[1] ?? "";
    const parts: string[] = [];
    const innerLit = /\((?:\\.|[^\\)])*\)/g;
    let inner: RegExpExecArray | null;
    while ((inner = innerLit.exec(body))) {
      parts.push(decodePdfLiteral(inner[0].slice(1, -1)));
    }
    const innerHex = /<([0-9A-Fa-f\s]+)>/g;
    while ((inner = innerHex.exec(body))) {
      parts.push(decodePdfHex(inner[1] ?? ""));
    }
    const joined = parts.join("").trim();
    if (joined) into.push(joined);
  }
}

function inflatePdfStream(raw: Buffer): string | null {
  try {
    return inflateSync(raw).toString("latin1");
  } catch {
    try {
      return inflateRawSync(raw).toString("latin1");
    } catch {
      return null;
    }
  }
}

/**
 * Best-effort PDF text extraction without Chromium.
 * Reads literal/hex Tj/TJ operators from uncompressed and FlateDecode streams.
 */
export function extractPdfText(bytes: Uint8Array, maxChars = 80_000): string {
  const latin1 = Buffer.from(bytes).toString("latin1");
  const texts: string[] = [];
  collectPdfStrings(latin1, texts);

  const streamRe = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match: RegExpExecArray | null;
  while ((match = streamRe.exec(latin1))) {
    const raw = Buffer.from(match[1] ?? "", "latin1");
    const inflated = inflatePdfStream(raw);
    if (inflated) collectPdfStrings(inflated, texts);
    else collectPdfStrings(raw.toString("latin1"), texts);
  }

  const joined = texts.join(" ").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  return joined.slice(0, maxChars);
}
