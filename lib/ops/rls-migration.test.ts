import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { join } from "node:path";

const sql = readFileSync(
  join(process.cwd(), "supabase/migrations/20261221120000_ops_phase1.sql"),
  "utf8"
);

const TABLES = [
  "ops_jobs",
  "ops_voice_notes",
  "ops_job_entries",
  "ops_rate_card_items",
  "ops_quotes_and_docs",
  "ops_team_alerts",
];

test("every ops table enables and forces RLS", () => {
  for (const table of TABLES) {
    assert.match(sql, new RegExp(`alter table public\\.${table} enable row level security;`));
    assert.match(sql, new RegExp(`alter table public\\.${table} force row level security;`));
  }
});

test("ops policies are authenticated staff-only and never target anon", () => {
  assert.equal((sql.match(/create policy[\s\S]{0,200}to anon/gi) || []).length, 0);
  assert.doesNotMatch(sql, /for \w+ to anon/i);
  assert.match(sql, /revoke all on table public\.ops_jobs from public, anon, authenticated;/);
  assert.match(sql, /private\.is_ops_staff\(\)/);
  assert.match(sql, /app_metadata/);
  assert.doesNotMatch(sql, /auth\.jwt\(\)\) -> 'user_metadata'/);
});

test("voice storage bucket is private", () => {
  assert.match(sql, /'ops-voice-notes'/);
  assert.match(sql, /public = excluded.public/);
  assert.match(sql, /bucket_id = 'ops-voice-notes'/);
});
