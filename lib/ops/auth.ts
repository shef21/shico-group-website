import "server-only";

import { SHICO_COMPANY_ID, UUID_RE } from "./constants";
import { staffContextFromClaims, isCompanyIdSpoof, isRoleSpoof } from "./claims";
import { readDeviceApiKeyHeader, verifyDeviceApiKey } from "./device-key";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/keys";
import type { OpsAuthContext } from "./types";

export type AuthFailure = {
  ok: false;
  status: number;
  message: string;
};

export type AuthSuccess = {
  ok: true;
  context: OpsAuthContext;
};

export type AuthResult = AuthFailure | AuthSuccess;

function deviceCompanyId(): string | null {
  const fromEnv = process.env.OPS_COMPANY_ID?.trim();
  if (fromEnv && UUID_RE.test(fromEnv)) return fromEnv;
  if (UUID_RE.test(SHICO_COMPANY_ID)) return SHICO_COMPANY_ID;
  return null;
}

export async function requireOpsStaff(): Promise<AuthResult> {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      status: 503,
      message:
        "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    };
  }

  const supabase = await createServerSupabaseClient();
  const { data } = await supabase.auth.getClaims();
  const claims = (data?.claims ?? null) as Record<string, unknown> | null;
  const staff = staffContextFromClaims(claims);
  if (!staff) {
    return { ok: false, status: 401, message: "Staff sign-in required." };
  }
  return { ok: true, context: staff };
}

/**
 * Staff cookie session, or handheld device key on POST /api/ops/voice.
 * company_id and role are never taken from the client body.
 */
export async function requireOpsRequest(
  request: Request,
  options: { allowDeviceKey?: boolean } = {}
): Promise<AuthResult> {
  const staff = await requireOpsStaff();
  if (staff.ok) return staff;

  if (!options.allowDeviceKey) return staff;

  const provided = readDeviceApiKeyHeader(request.headers.get("x-device-api-key"));
  const expected = process.env.OPS_DEVICE_API_KEY;
  if (!verifyDeviceApiKey(provided, expected)) {
    if (staff.status === 503) return staff;
    return { ok: false, status: 401, message: "Staff sign-in or valid device API key required." };
  }

  const companyId = deviceCompanyId();
  if (!companyId) {
    return {
      ok: false,
      status: 503,
      message: "OPS_COMPANY_ID is missing or invalid on the server.",
    };
  }

  return {
    ok: true,
    context: {
      source: "device",
      userId: null,
      role: "device",
      companyId,
    },
  };
}

export function rejectSpoofedAuthFields(
  body: Record<string, unknown> | null,
  context: OpsAuthContext
): AuthFailure | null {
  if (!body) return null;
  if (isCompanyIdSpoof(body.company_id, context.companyId)) {
    return { ok: false, status: 403, message: "company_id cannot be supplied by the client." };
  }
  if (isRoleSpoof(body.role) || isRoleSpoof(body.app_metadata) || isRoleSpoof(body.user_metadata)) {
    return { ok: false, status: 403, message: "Role claims cannot be supplied by the client." };
  }
  return null;
}
