import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { join } from "node:path";

const sql = readFileSync(
  join(process.cwd(), "supabase/migrations/20261221180000_ops_phase3.sql"),
  "utf8"
);

test("phase 3 SQL is additive and never grants anon", () => {
  assert.doesNotMatch(sql, /to anon/i);
  assert.doesNotMatch(sql, /create policy/i);
  assert.match(sql, /ops_team_alerts/);
  assert.match(sql, /source/);
  assert.match(sql, /No anon policies/);
});
