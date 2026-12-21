import { createOpsPdf, isPdfBytes } from "./pdf-kit";
import type { MethodologyJobInput } from "./types";

export { isPdfBytes };

export async function buildMethodologyPdf(input: MethodologyJobInput): Promise<Uint8Array> {
  const title = input.title.trim().slice(0, 200) || "Untitled project";
  const clientName = input.clientName.trim().slice(0, 200) || "Client";
  const suburbOrSite = input.suburbOrSite.trim().slice(0, 200) || "Site";

  const kit = await createOpsPdf({
    title: `Construction Methodology — ${title}`,
    subtitle: "Construction Methodology  ·  Confidential — staff use",
    subject: "Construction methodology",
  });

  kit.addHeading("Project Overview & Scope");
  kit.addParagraph(`Project: ${title}`);
  kit.addParagraph(`Client: ${clientName}`);
  kit.addParagraph(`Site: ${suburbOrSite}`);
  kit.addBullets(input.scopeNotes.map((s) => s.slice(0, 400)).slice(0, 12));

  kit.addHeading("Surface / Site Preparation");
  kit.addParagraph(
    "Establish access, protect adjacent finishes, isolate services where required, and confirm setting-out against the latest drawings and BOQ before any making-good or installation starts."
  );
  kit.addBullets([
    "Set out working areas and protect floors, joinery, and occupied tenant spaces.",
    "Confirm substrate condition; remove unsound material and make good.",
    "Verify services (water, power, waste) and isolate as instructed.",
  ]);

  kit.addHeading("Step-by-Step Execution Methodology");
  kit.addBullets(
    input.scopeNotes.length
      ? input.scopeNotes.map((s) => s.slice(0, 400)).slice(0, 12)
      : [
          "Mobilise plant, materials, and nominated trades in the agreed sequence.",
          "Install to manufacturer specifications and the approved samples.",
          "Inspect each stage before covering up; record snags for close-out.",
        ]
  );

  kit.addHeading("Materials & Quality Control");
  kit.addBullets(
    input.boqLines.length
      ? input.boqLines.map((s) => s.slice(0, 400)).slice(0, 16)
      : ["Materials as per the approved rate card and BOQ, stored dry and used within shelf life."]
  );
  kit.addParagraph(
    "Quality: workmanship to SANS / manufacturer data sheets. Hold points at substrate, first-fix, and completion."
  );

  kit.addHeading("OHS Act / Construction Regulations — Safety & Environmental");
  kit.addBullets(
    input.safetyNotes.length
      ? input.safetyNotes.map((s) => s.slice(0, 400)).slice(0, 12)
      : [
          "Comply with the Occupational Health and Safety Act 85 of 1993 and Construction Regulations.",
          "PPE, induction, and toolbox talks before work each day.",
          "Housekeeping, dust/noise control, and waste separation on site.",
          "Report incidents immediately to the site supervisor.",
        ]
  );

  kit.addHeading("Programme / Sequencing");
  kit.addBullets(
    input.programmeNotes.length
      ? input.programmeNotes.map((s) => s.slice(0, 400)).slice(0, 8)
      : [
          "Sequence: isolate → prepare → install → inspect → snag → handover.",
          "Working hours as agreed with the client / principal agent.",
        ]
  );

  kit.addHeading("Sign-Off Block");
  kit.addParagraph("I confirm this methodology has been reviewed for this project.");
  kit.addSignOff(["Prepared by (Shico)", "Reviewed by (Contracts)", "Accepted by (Client)"]);

  return kit.save();
}
