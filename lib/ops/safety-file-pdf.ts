import { createOpsPdf, isPdfBytes } from "./pdf-kit";
import {
  buildHiraRows,
  buildLegalChecklist,
  buildSwpAndPpe,
  inferSafetyTrades,
} from "./safety-profile";

export { isPdfBytes };

export type SafetyFileInput = {
  title: string;
  clientName: string;
  suburbOrSite: string;
  scopeText: string;
  safetyNotes: string[];
  emergencyNotes: string[];
};

export async function buildSafetyFilePdf(input: SafetyFileInput): Promise<Uint8Array> {
  const title = input.title.trim().slice(0, 200) || "Untitled project";
  const clientName = input.clientName.trim().slice(0, 200) || "Client";
  const suburbOrSite = input.suburbOrSite.trim().slice(0, 200) || "Site";
  const trades = inferSafetyTrades(`${title} ${input.scopeText} ${input.safetyNotes.join(" ")}`);
  const hira = buildHiraRows(trades);
  const { swp, ppe } = buildSwpAndPpe(trades);
  const legal = buildLegalChecklist(trades);

  const kit = await createOpsPdf({
    title: `Site Safety File Pack — ${title}`,
    subtitle: "OHS Act 85 of 1993  ·  Construction Regulations 2014  ·  Confidential",
    subject: "OHS Act 85 of 1993 & Construction Regulations 2014 Site Safety File Pack — HIRA",
  });

  kit.addHeading("Cover & Document Index");
  kit.addParagraph(`Project: ${title}`);
  kit.addParagraph(`Client / tenant: ${clientName}`);
  kit.addParagraph(`Site: ${suburbOrSite}`);
  kit.addParagraph(
    "This pack is the site-specific safety file for Shico Projects & Constructors under the Occupational Health and Safety Act 85 of 1993 and the Construction Regulations 2014."
  );
  kit.addBullets([
    "1. Cover & document index",
    "2. Site-specific HIRA",
    "3. Safe work procedures & PPE",
    "4. Legal appointments & compliance checklist",
    "5. Emergency contacts & incident reporting",
  ]);

  kit.addHeading("Site-Specific Hazard Identification & Risk Assessment (HIRA)");
  kit.addTable(
    ["Hazard", "Risk", "Control", "Residual"],
    hira.map((row) => [row.hazard, row.risk, row.control, row.residual])
  );
  if (input.safetyNotes.length) {
    kit.addParagraph("Notes from site / voice:");
    kit.addBullets(input.safetyNotes);
  }

  kit.addHeading("Safe Work Procedures (SWP) & Required PPE");
  kit.addBullets(swp);
  kit.addParagraph("PPE checklist (tick on site):");
  kit.addBullets(ppe);

  kit.addHeading("Legal Appointments & Compliance Checklist");
  kit.addBullets(legal);
  kit.addParagraph(
    "Placeholders: attach the current COIDA Letter of Good Standing, induction register, and medicals behind this page."
  );

  kit.addHeading("Emergency Contacts & Incident Reporting");
  kit.addBullets(
    input.emergencyNotes.length
      ? input.emergencyNotes
      : [
          "Stop work and make the area safe.",
          "First aider attends. Dial 112 / local emergency services if needed.",
          "Notify the construction manager and Shico office immediately.",
          "Record the incident in the register within 24 hours. Do not disturb the scene if it is a serious incident.",
        ]
  );

  kit.addHeading("Sign-Off");
  kit.addParagraph("I confirm this Site Safety File Pack has been reviewed for this project.");
  kit.addSignOff([
    "Prepared by (Shico)",
    "CR 8(1) Construction manager",
    "Client / principal agent",
  ]);

  return kit.save();
}
