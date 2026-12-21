import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";

export const PAGE_WIDTH = 595.28;
export const PAGE_HEIGHT = 841.89;
export const MARGIN = 48;
export const ACCENT = rgb(1, 0.4196, 0.2078);
export const BLACK = rgb(0.07, 0.07, 0.07);
export const MUTED = rgb(0.35, 0.35, 0.35);
export const RULE = rgb(0.85, 0.85, 0.85);
export const WHITE = rgb(1, 1, 1);

export function wrapText(font: PDFFont, text: string, size: number, maxWidth: number): string[] {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) <= maxWidth) {
      current = next;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [""];
}

export function isPdfBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length > 8 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  );
}

export type OpsPdfKit = {
  addHeading: (title: string) => void;
  addParagraph: (text: string, size?: number) => void;
  addBullets: (items: string[], fallback?: string) => void;
  addTable: (headers: string[], rows: string[][]) => void;
  addSignOff: (labels: string[]) => void;
  save: () => Promise<Uint8Array>;
};

export async function createOpsPdf(input: {
  title: string;
  subtitle: string;
  subject: string;
}): Promise<OpsPdfKit> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(input.title);
  pdf.setAuthor("Shico Projects & Constructors");
  pdf.setCreator("Shico Ops");
  pdf.setSubject(input.subject);

  const headingFont = await pdf.embedFont(StandardFonts.HelveticaBold);
  const bodyFont = await pdf.embedFont(StandardFonts.Helvetica);

  const pages: PDFPage[] = [];
  const first = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  pages.push(first);
  let page = first;
  let y = PAGE_HEIGHT - 96;

  const drawHeader = (target: PDFPage) => {
    target.drawRectangle({
      x: 0,
      y: PAGE_HEIGHT - 72,
      width: PAGE_WIDTH,
      height: 72,
      color: BLACK,
    });
    target.drawRectangle({
      x: 0,
      y: PAGE_HEIGHT - 76,
      width: PAGE_WIDTH,
      height: 4,
      color: ACCENT,
    });
    target.drawText("SHICO PROJECTS & CONSTRUCTORS", {
      x: MARGIN,
      y: PAGE_HEIGHT - 38,
      size: 14,
      font: headingFont,
      color: WHITE,
    });
    target.drawText(input.subtitle.slice(0, 90), {
      x: MARGIN,
      y: PAGE_HEIGHT - 56,
      size: 9,
      font: bodyFont,
      color: rgb(0.85, 0.85, 0.85),
    });
  };

  drawHeader(first);

  const ensure = (need: number) => {
    if (y - need < MARGIN + 36) {
      const next = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      pages.push(next);
      page = next;
      y = PAGE_HEIGHT - 96;
    }
  };

  const addHeading = (title: string) => {
    ensure(36);
    page.drawText(title.toUpperCase(), {
      x: MARGIN,
      y,
      size: 11,
      font: headingFont,
      color: ACCENT,
    });
    y -= 8;
    page.drawLine({
      start: { x: MARGIN, y },
      end: { x: PAGE_WIDTH - MARGIN, y },
      thickness: 0.6,
      color: RULE,
    });
    y -= 16;
  };

  const addParagraph = (text: string, size = 10) => {
    const lines = wrapText(bodyFont, text, size, PAGE_WIDTH - MARGIN * 2);
    for (const line of lines) {
      ensure(14);
      page.drawText(line, {
        x: MARGIN,
        y,
        size,
        font: bodyFont,
        color: BLACK,
      });
      y -= 14;
    }
    y -= 6;
  };

  const addBullets = (items: string[], fallback = "To be confirmed on site with the contracts manager.") => {
    const list = items.map((i) => i.trim()).filter(Boolean).slice(0, 16);
    if (list.length === 0) {
      addParagraph(fallback);
      return;
    }
    for (const item of list) {
      const lines = wrapText(bodyFont, `•  ${item}`, 10, PAGE_WIDTH - MARGIN * 2);
      for (const line of lines) {
        ensure(14);
        page.drawText(line, {
          x: MARGIN,
          y,
          size: 10,
          font: bodyFont,
          color: BLACK,
        });
        y -= 14;
      }
    }
    y -= 6;
  };

  const addTable = (headers: string[], rows: string[][]) => {
    const width = PAGE_WIDTH - MARGIN * 2;
    const cols = Math.max(headers.length, 1);
    const colW = width / cols;
    const drawRow = (cells: string[], header: boolean) => {
      const wrapped = cells.map((cell, i) =>
        wrapText(header ? headingFont : bodyFont, cell || " ", 8, colW - 8)
      );
      const lineCount = Math.max(1, ...wrapped.map((w) => w.length));
      const rowH = lineCount * 11 + 8;
      ensure(rowH + 2);
      if (header) {
        page.drawRectangle({
          x: MARGIN,
          y: y - rowH + 4,
          width,
          height: rowH,
          color: rgb(0.96, 0.96, 0.96),
        });
      }
      for (let c = 0; c < cols; c += 1) {
        const lines = wrapped[c] ?? [""];
        lines.forEach((line, li) => {
          page.drawText(line, {
            x: MARGIN + c * colW + 4,
            y: y - 10 - li * 11,
            size: 8,
            font: header ? headingFont : bodyFont,
            color: BLACK,
          });
        });
      }
      page.drawLine({
        start: { x: MARGIN, y: y - rowH + 4 },
        end: { x: MARGIN + width, y: y - rowH + 4 },
        thickness: 0.4,
        color: RULE,
      });
      y -= rowH;
    };
    drawRow(headers, true);
    for (const row of rows.slice(0, 20)) {
      drawRow(headers.map((_, i) => row[i] ?? ""), false);
    }
    y -= 8;
  };

  const addSignOff = (labels: string[]) => {
    ensure(28 * labels.length + 20);
    for (const label of labels) {
      ensure(28);
      page.drawText(label, {
        x: MARGIN,
        y,
        size: 9,
        font: bodyFont,
        color: MUTED,
      });
      page.drawLine({
        start: { x: MARGIN + 180, y },
        end: { x: PAGE_WIDTH - MARGIN, y },
        thickness: 0.5,
        color: RULE,
      });
      y -= 26;
    }
  };

  const save = async () => {
    for (let i = 0; i < pages.length; i += 1) {
      const target = pages[i]!;
      if (i > 0) drawHeader(target);
      target.drawText(`Page ${i + 1} of ${pages.length}`, {
        x: MARGIN,
        y: 28,
        size: 8,
        font: bodyFont,
        color: MUTED,
      });
      target.drawText("Shico Projects & Constructors", {
        x: PAGE_WIDTH - MARGIN - 160,
        y: 28,
        size: 8,
        font: bodyFont,
        color: MUTED,
      });
    }
    return pdf.save();
  };

  return { addHeading, addParagraph, addBullets, addTable, addSignOff, save };
}
