import assert from "node:assert/strict";
import { test } from "node:test";
import { splitTranscriptIntoTabs } from "./categorize";

test("one walkaround splits into quotes, alerts, and safety", () => {
  const split = splitTranscriptIntoTabs(
    "At the Umhlanga warehouse job: client wants an extra 20 m2 dry-wall partition — quote it at our standard rate. Also tell the office we're short 10 bags of adhesive for tomorrow morning, and note we need scaffolding PPE added to the safety file."
  );
  const cats = split.entries.map((e) => e.category).sort();
  assert.ok(cats.includes("quotes") || cats.includes("variations"));
  assert.ok(cats.includes("team_alerts") || cats.includes("safety_file"));
  assert.ok(split.alert);
  assert.equal(split.alert?.severity, "urgent");
});
