import assert from "node:assert/strict";
import { test } from "node:test";
import { isCompanyIdSpoof, isRoleSpoof, staffContextFromClaims } from "./claims";

const COMPANY = "8c1a0e2e-6b3f-4d9a-9c7e-1f2a3b4c5d6e";

test("staff context reads app_metadata only", () => {
  const staff = staffContextFromClaims({
    sub: "user-1",
    role: "authenticated",
    app_metadata: { role: "admin", company_id: COMPANY },
    user_metadata: { role: "admin", company_id: "00000000-0000-4000-8000-000000000099" },
  });
  assert.deepEqual(staff, {
    source: "staff",
    userId: "user-1",
    role: "admin",
    companyId: COMPANY,
  });
});

test("user_metadata role cannot grant staff access", () => {
  const staff = staffContextFromClaims({
    sub: "user-1",
    role: "authenticated",
    user_metadata: { role: "admin", company_id: COMPANY },
  });
  assert.equal(staff, null);
});

test("client JWT role authenticated is not staff", () => {
  const staff = staffContextFromClaims({
    sub: "user-1",
    role: "authenticated",
    app_metadata: { role: "client", company_id: COMPANY },
  });
  assert.equal(staff, null);
});

test("missing company_id is rejected", () => {
  const staff = staffContextFromClaims({
    sub: "user-1",
    app_metadata: { role: "staff" },
  });
  assert.equal(staff, null);
});

test("spoofed company_id from the client is rejected", () => {
  assert.equal(isCompanyIdSpoof("00000000-0000-4000-8000-000000000099", COMPANY), true);
  assert.equal(isCompanyIdSpoof(COMPANY, COMPANY), false);
  assert.equal(isCompanyIdSpoof(undefined, COMPANY), false);
  assert.equal(isCompanyIdSpoof("", COMPANY), true);
  assert.equal(isRoleSpoof("admin"), true);
  assert.equal(isRoleSpoof(undefined), false);
});
