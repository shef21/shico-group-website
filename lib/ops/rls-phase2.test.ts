import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { join } from "node:path";

const sql = readFileSync(
  join(process.cwd(), "supabase/migrations/20261221150000_ops_phase2.sql"),
  "utf8"
);

test("ops_documents enables and forces RLS", () => {
  assert.match(sql, /alter table public\.ops_documents enable row level security;/);
  assert.match(sql, /alter table public\.ops_documents force row level security;/);
});

test("phase 2 policies are authenticated staff-only and never target anon", () => {
  assert.equal((sql.match(/create policy[\s\S]{0,200}to anon/gi) || []).length, 0);
  assert.doesNotMatch(sql, /for \w+ to anon/i);
  assert.match(sql, /revoke all on table public\.ops_documents from public, anon, authenticated;/);
  assert.match(sql, /private\.is_ops_staff\(\)/);
  assert.doesNotMatch(sql, /user_metadata/);
});

test("ops-documents bucket is private and company-scoped", () => {
  assert.match(sql, /'ops-documents'/);
  assert.match(sql, /public = excluded.public/);
  assert.match(sql, /bucket_id = 'ops-documents'/);
  assert.match(sql, /split_part\(name, '\/', 1\) = \(select private.ops_company_id\(\)\)::text/);
});
