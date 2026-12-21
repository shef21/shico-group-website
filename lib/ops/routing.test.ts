import assert from "node:assert/strict";
import { test } from "node:test";
import { routeVoiceNote } from "./routing";
import type { OpsJob } from "./types";

const umhlanga: OpsJob = {
  id: "11111111-1111-4111-8111-111111111111",
  company_id: "8c1a0e2e-6b3f-4d9a-9c7e-1f2a3b4c5d6e",
  title: "Umhlanga warehouse",
  client_name: "Acme Logistics",
  suburb_or_site: "Umhlanga",
  aliases: ["warehouse job"],
  status: "active",
  created_at: new Date().toISOString(),
};

const ballito: OpsJob = {
  ...umhlanga,
  id: "22222222-2222-4222-8222-222222222222",
  title: "Ballito mall fit-out",
  client_name: "Other Client",
  suburb_or_site: "Ballito",
  aliases: [],
};

test("high-confidence unique site name auto-files", () => {
  const result = routeVoiceNote(
    [umhlanga, ballito],
    "At the Umhlanga warehouse job: client wants an extra 20 m2 dry-wall partition."
  );
  assert.equal(result.status, "auto_filed");
  assert.equal(result.job?.id, umhlanga.id);
  assert.ok(result.confidence >= 0.82);
});

test("ambiguous or empty transcripts go to needs_tag", () => {
  const none = routeVoiceNote([umhlanga, ballito], "Need extra adhesive tomorrow.");
  assert.equal(none.status, "needs_tag");
  const empty = routeVoiceNote([umhlanga], "   ");
  assert.equal(empty.status, "needs_tag");
});
