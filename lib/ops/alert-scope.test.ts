import assert from "node:assert/strict";
import { test } from "node:test";
import { buildAlertInsert, isAlertTenantScoped } from "./alert-scope";

const COMPANY = "8c1a0e2e-6b3f-4d9a-9c7e-1f2a3b4c5d6e";
const OTHER = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";

test("alert create uses server company_id and ignores client company_id", () => {
  const built = buildAlertInsert(
    COMPANY,
    {
      message: "Cement short for tomorrow",
      severity: "urgent",
      company_id: OTHER,
      job_id: OTHER,
    },
    "manual"
  );
  assert.equal(built.ok, true);
  if (built.ok) {
    assert.equal(built.row.company_id, COMPANY);
    assert.notEqual(built.row.company_id, OTHER);
    assert.equal(built.row.severity, "urgent");
    assert.equal(built.row.source, "manual");
  }
});

test("alert ack is tenant-scoped", () => {
  assert.equal(isAlertTenantScoped(COMPANY, COMPANY), true);
  assert.equal(isAlertTenantScoped(OTHER, COMPANY), false);
});

test("empty alert message is rejected", () => {
  const built = buildAlertInsert(COMPANY, { message: "  " }, "voice");
  assert.equal(built.ok, false);
});
