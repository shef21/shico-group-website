import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { MethodologyJobInput } from "./types";

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 48;
const ACCENT = rgb(1, 0.4196, 0.2078);
const BLACK = rgb(0.07, 0.07, 0.07);
const MUTED = rgb(0.35, 0.35, 0.35);
const RULE = rgb(0.85, 0.85, 0.85);

function wrapText(font: PDFFont, text: string, size: number, maxWidth: number): string[] {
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

type Cursor = { page: PDFPage; y: number; pages: PDFPage[] };

async function layout(input: MethodologyJobInput): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Construction Methodology — ${input.title}`);
  pdf.setAuthor("Shico Projects & Constructors");
  pdf.setCreator("Shico Ops");
  pdf.setSubject("Construction methodology");

  const headingFont = await pdf.embedFont(StandardFonts.HelveticaBold);
  const bodyFont = await pdf.embedFont(StandardFonts.Helvetica);

  const pages: PDFPage[] = [];
  const first = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  pages.push(first);
  const cursor: Cursor = { page: first, y: PAGE_HEIGHT - MARGIN, pages };

  const ensure = (need: number) => {
    if (cursor.y - need < MARGIN + 36) {
      const next = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      cursor.pages.push(next);
      cursor.page = next;
      cursor.y = PAGE_HEIGHT - 96;
    }
  };

  const drawHeader = (page: PDFPage) => {
    page.drawRectangle({
      x: 0,
      y: PAGE_HEIGHT - 72,
      width: PAGE_WIDTH,
      height: 72,
      color: BLACK,
    });
    page.drawRectangle({
      x: 0,
      y: PAGE_HEIGHT - 76,
      width: PAGE_WIDTH,
      height: 4,
      color: ACCENT,
    });
    page.drawText("SHICO PROJECTS & CONSTRUCTORS", {
      x: MARGIN,
      y: PAGE_HEIGHT - 38,
      size: 14,
      font: headingFont,
      color: rgb(1, 1, 1),
    });
    page.drawText("Construction Methodology  ·  Confidential — staff use", {
      x: MARGIN,
      y: PAGE_HEIGHT - 56,
      size: 9,
      font: bodyFont,
      color: rgb(0.85, 0.85, 0.85),
    });
  };

  for (const page of cursor.pages) drawHeader(page);
  cursor.y = PAGE_HEIGHT - 96;

  const addHeading = (title: string) => {
    ensure(36);
    cursor.page.drawText(title.toUpperCase(), {
      x: MARGIN,
      y: cursor.y,
      size: 11,
      font: headingFont,
      color: ACCENT,
    });
    cursor.y -= 8;
    cursor.page.drawLine({
      start: { x: MARGIN, y: cursor.y },
      end: { x: PAGE_WIDTH - MARGIN, y: cursor.y },
      thickness: 0.6,
      color: RULE,
    });
    cursor.y -= 16;
  };

  const addParagraph = (text: string, size = 10) => {
    const lines = wrapText(bodyFont, text, size, PAGE_WIDTH - MARGIN * 2);
    for (const line of lines) {
      ensure(14);
      cursor.page.drawText(line, {
        x: MARGIN,
        y: cursor.y,
        size,
        font: bodyFont,
        color: BLACK,
      });
      cursor.y -= 14;
    }
    cursor.y -= 6;
  };

  const addBullets = (items: string[]) => {
    const list = items.map((i) => i.trim()).filter(Boolean).slice(0, 12);
    if (list.length === 0) {
      addParagraph("To be confirmed on site with the contracts manager.");
      return;
    }
    for (const item of list) {
      const lines = wrapText(bodyFont, `•  ${item}`, 10, PAGE_WIDTH - MARGIN * 2);
      for (const line of lines) {
        ensure(14);
        cursor.page.drawText(line, {
          x: MARGIN,
          y: cursor.y,
          size: 10,
          font: bodyFont,
          color: BLACK,
        });
        cursor.y -= 14;
      }
    }
    cursor.y -= 6;
  };

  addHeading("Project Overview & Scope");
  addParagraph(`Project: ${input.title}`);
  addParagraph(`Client: ${input.clientName}`);
  addParagraph(`Site: ${input.suburbOrSite}`);
  addBullets(input.scopeNotes);

  addHeading("Surface / Site Preparation");
  addParagraph(
    "Establish access, protect adjacent finishes, isolate services where required, and confirm setting-out against the latest drawings and BOQ before any making-good or installation starts."
  );
  addBullets([
    "Set out working areas and protect floors, joinery, and occupied tenant spaces.",
    "Confirm substrate condition; remove unsound material and make good.",
    "Verify services (water, power, waste) and isolate as instructed.",
  ]);

  addHeading("Step-by-Step Execution Methodology");
  addBullets(
    input.scopeNotes.length
      ? input.scopeNotes
      : [
          "Mobilise plant, materials, and nominated trades in the agreed sequence.",
          "Install to manufacturer specifications and the approved samples.",
          "Inspect each stage before covering up; record snags for close-out.",
        ]
  );

  addHeading("Materials & Quality Control");
  addBullets(
    input.boqLines.length
      ? input.boqLines
      : ["Materials as per the approved rate card and BOQ, stored dry and used within shelf life."]
  );
  addParagraph(
    "Quality: workmanship to SANS / manufacturer data sheets. Hold points at substrate, first-fix, and completion."
  );

  addHeading("OHS Act / Construction Regulations — Safety & Environmental");
  addBullets(
    input.safetyNotes.length
      ? input.safetyNotes
      : [
          "Comply with the Occupational Health and Safety Act 85 of 1993 and Construction Regulations.",
          "PPE, induction, and toolbox talks before work each day.",
          "Housekeeping, dust/noise control, and waste separation on site.",
          "Report incidents immediately to the site supervisor.",
        ]
  );

  addHeading("Programme / Sequencing");
  addBullets(
    input.programmeNotes.length
      ? input.programmeNotes
      : [
          "Sequence: isolate → prepare → install → inspect → snag → handover.",
          "Working hours as agreed with the client / principal agent.",
        ]
  );

  addHeading("Sign-Off Block");
  ensure(110);
  addParagraph("I confirm this methodology has been reviewed for this project.", 10);
  const labels = ["Prepared by (Shico)", "Reviewed by (Contracts)", "Accepted by (Client)"];
  for (const label of labels) {
    ensure(28);
    cursor.page.drawText(label, {
      x: MARGIN,
      y: cursor.y,
      size: 9,
      font: bodyFont,
      color: MUTED,
    });
    cursor.page.drawLine({
      start: { x: MARGIN + 160, y: cursor.y },
      end: { x: PAGE_WIDTH - MARGIN, y: cursor.y },
      thickness: 0.5,
      color: RULE,
    });
    cursor.y -= 26;
  }

  for (let i = 0; i < cursor.pages.length; i += 1) {
    const page = cursor.pages[i]!;
    if (i > 0) drawHeader(page);
    page.drawText(`Page ${i + 1} of ${cursor.pages.length}`, {
      x: MARGIN,
      y: 28,
      size: 8,
      font: bodyFont,
      color: MUTED,
    });
    page.drawText("Shico Projects & Constructors", {
      x: PAGE_WIDTH - MARGIN - 160,
      y: 28,
      size: 8,
      font: bodyFont,
      color: MUTED,
    });
  }

  return pdf.save();
}

export async function buildMethodologyPdf(input: MethodologyJobInput): Promise<Uint8Array> {
  const title = input.title.trim().slice(0, 200) || "Untitled project";
  const clientName = input.clientName.trim().slice(0, 200) || "Client";
  const suburbOrSite = input.suburbOrSite.trim().slice(0, 200) || "Site";
  const bytes = await layout({
    title,
    clientName,
    suburbOrSite,
    scopeNotes: input.scopeNotes.map((s) => s.slice(0, 400)).slice(0, 12),
    safetyNotes: input.safetyNotes.map((s) => s.slice(0, 400)).slice(0, 12),
    boqLines: input.boqLines.map((s) => s.slice(0, 400)).slice(0, 16),
    programmeNotes: input.programmeNotes.map((s) => s.slice(0, 400)).slice(0, 8),
  });
  return bytes;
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
