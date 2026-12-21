import { STAFF_ROLES, UUID_RE } from "./constants";
import type { OpsStaffContext, StaffRole } from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/**
 * Build staff context from a verified JWT.
 * Uses app_metadata only. user_metadata is ignored because it is user-editable.
 * Top-level JWT `role` is the Postgres role (authenticated) and is never treated as staff.
 */
export function staffContextFromClaims(
  claims: Record<string, unknown> | null | undefined
): OpsStaffContext | null {
  if (!claims) return null;

  const userId = typeof claims.sub === "string" ? claims.sub : null;
  if (!userId) return null;

  const appMeta = isRecord(claims.app_metadata) ? claims.app_metadata : null;
  if (!appMeta) return null;

  const role = typeof appMeta.role === "string" ? appMeta.role : "";
  const companyId =
    typeof appMeta.company_id === "string" ? appMeta.company_id : "";

  if (!(STAFF_ROLES as readonly string[]).includes(role)) return null;
  if (!UUID_RE.test(companyId)) return null;

  return {
    source: "staff",
    userId,
    role: role as StaffRole,
    companyId,
  };
}

/** True when a client tried to send a company_id that does not match the auth context. */
export function isCompanyIdSpoof(
  suppliedCompanyId: unknown,
  authCompanyId: string
): boolean {
  if (suppliedCompanyId === undefined || suppliedCompanyId === null) {
    return false;
  }
  if (typeof suppliedCompanyId !== "string" || suppliedCompanyId === "") {
    return true;
  }
  return suppliedCompanyId !== authCompanyId;
}

export function isRoleSpoof(suppliedRole: unknown): boolean {
  return suppliedRole !== undefined && suppliedRole !== null && suppliedRole !== "";
}
