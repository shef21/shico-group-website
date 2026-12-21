export type SafetyTrade = "epoxy" | "roof" | "heights" | "chemical" | "general";

export type HiraRow = {
  hazard: string;
  risk: string;
  control: string;
  residual: string;
};

export function inferSafetyTrades(text: string): SafetyTrade[] {
  const t = text.toLowerCase();
  const trades = new Set<SafetyTrade>();
  if (/\b(epoxy|floor coating|screed|self[- ]levelling)\b/.test(t)) trades.add("epoxy");
  if (/\b(roof|waterproof|torch[- ]on|membrane|gutter)\b/.test(t)) trades.add("roof");
  if (/\b(height|scaffold|ladder|fall arrest|harness|edge protection)\b/.test(t)) {
    trades.add("heights");
  }
  if (/\b(solvent|thinner|chemical|isocyanate|voc|paint fumes)\b/.test(t)) trades.add("chemical");
  if (trades.size === 0) trades.add("general");
  if ((trades.has("roof") || trades.has("epoxy")) && !trades.has("heights") && /\broof\b/.test(t)) {
    trades.add("heights");
  }
  return [...trades];
}

export function buildHiraRows(trades: SafetyTrade[]): HiraRow[] {
  const rows: HiraRow[] = [
    {
      hazard: "Slips, trips and housekeeping",
      risk: "Sprain / laceration",
      control: "Clear access, signage, daily housekeeping",
      residual: "Low",
    },
    {
      hazard: "Hand tools and light plant",
      risk: "Cut / impact",
      control: "Guards on, trained operators, PPE",
      residual: "Low",
    },
  ];
  if (trades.includes("heights") || trades.includes("roof")) {
    rows.push({
      hazard: "Working at heights / roof edges",
      risk: "Fall from height — fatality",
      control: "Fall protection plan, harness, edge protection, CR 10",
      residual: "Medium",
    });
  }
  if (trades.includes("epoxy") || trades.includes("chemical")) {
    rows.push({
      hazard: "Chemical / solvent / epoxy resins",
      risk: "Inhalation, dermatitis, fire",
      control: "SDS on file, ventilation, gloves, no smoking",
      residual: "Medium",
    });
  }
  if (trades.includes("roof")) {
    rows.push({
      hazard: "Roof waterproofing materials (torch-on / primers)",
      risk: "Burns, fumes, fire",
      control: "Hot-work permit, extinguisher, exclusion zone",
      residual: "Medium",
    });
  }
  if (trades.includes("epoxy")) {
    rows.push({
      hazard: "Epoxy flooring application",
      risk: "Sensitization, VOC exposure",
      control: "Respirator as SDS, mix outdoors / extract, skin cover",
      residual: "Medium",
    });
  }
  rows.push({
    hazard: "Public / tenant interface",
    risk: "Third-party injury",
    control: "Barriers, induction of visitors, banksman",
    residual: "Low",
  });
  return rows;
}

export function buildSwpAndPpe(trades: SafetyTrade[]): { swp: string[]; ppe: string[] } {
  const swp = [
    "Site induction before work starts; sign the attendance register.",
    "Toolbox talk covering today's HIRA; stop work if conditions change.",
    "Isolate and lock out services before cutting, chasing, or hot work.",
  ];
  const ppe = ["Safety boots", "High-visibility vest", "Hard hat where overhead risk exists", "Gloves suitable to the task"];

  if (trades.includes("heights") || trades.includes("roof")) {
    swp.push(
      "Fall protection plan briefed. No work at height without a harness and a rescue plan."
    );
    ppe.push("Double-lanyard harness", "Anchor point inspected");
  }
  if (trades.includes("epoxy") || trades.includes("chemical")) {
    swp.push(
      "Read the SDS. Mix chemicals per manufacturer ratio. No eating/drinking in the mix area."
    );
    ppe.push("Chemical-resistant gloves", "Eye protection", "Respirator as per SDS");
  }
  if (trades.includes("roof")) {
    swp.push("Hot-work controls for torch-on. Fire watch 30 minutes after last flame.");
  }
  if (trades.includes("general") && trades.length === 1) {
    swp.push("General repairs: protect adjacent finishes, keep walkways open, snag as you go.");
  }
  return { swp, ppe };
}

export function buildLegalChecklist(trades: SafetyTrade[]): string[] {
  const items = [
    "CR 8(1) construction manager appointed in writing",
    "CR 8(7) assistant construction manager / supervisor appointed",
    "First aider appointed and certificate current",
    "SHE representative appointed (where required)",
    "COIDA Letter of Good Standing on file (placeholder — attach latest letter)",
    "Induction register signed by all persons on site",
    "Medical fitness certificates for designated persons",
  ];
  if (trades.includes("heights") || trades.includes("roof")) {
    items.push("Fall protection planner appointed; working-at-heights training current");
  }
  return items;
}
