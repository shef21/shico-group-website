import { asString, asUuid, isAlertSeverity } from "./validate";
import type { AlertSeverity, AlertSource } from "./types";

export const ALERT_SOURCES: readonly AlertSource[] = [
  "voice",
  "quote",
  "methodology",
  "safety_file",
  "manual",
];

export type AlertWriteInput = {
  message?: unknown;
  severity?: unknown;
  job_id?: unknown;
  company_id?: unknown;
  role?: unknown;
  source?: unknown;
};

/**
 * Tenant-scoped alert row. company_id is taken from auth context only.
 */
export function buildAlertInsert(
  authCompanyId: string,
  input: AlertWriteInput,
  source: AlertSource = "manual"
):
  | { ok: true; row: { company_id: string; job_id: string | null; message: string; severity: AlertSeverity; source: AlertSource } }
  | { ok: false; error: string } {
  const message = asString(input.message, 2000);
  if (!message) return { ok: false, error: "message is required." };
  const severity: AlertSeverity = isAlertSeverity(input.severity) ? input.severity : "info";
  const jobId = input.job_id == null || input.job_id === "" ? null : asUuid(input.job_id);
  if (input.job_id != null && input.job_id !== "" && !jobId) {
    return { ok: false, error: "job_id must be a UUID." };
  }
  const resolvedSource = ALERT_SOURCES.includes(source) ? source : "manual";
  return {
    ok: true,
    row: {
      company_id: authCompanyId,
      job_id: jobId,
      message,
      severity,
      source: resolvedSource,
    },
  };
}

export function isAlertTenantScoped(rowCompanyId: string, authCompanyId: string): boolean {
  return rowCompanyId === authCompanyId;
}
