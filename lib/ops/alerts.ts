import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { AlertSeverity, AlertSource } from "./types";
import { buildAlertInsert } from "./alert-scope";

export async function insertTeamAlert(
  db: SupabaseClient,
  input: {
    companyId: string;
    jobId?: string | null;
    voiceNoteId?: string | null;
    message: string;
    severity?: AlertSeverity;
    source: AlertSource;
  }
): Promise<boolean> {
  const built = buildAlertInsert(
    input.companyId,
    {
      message: input.message,
      severity: input.severity,
      job_id: input.jobId ?? null,
    },
    input.source
  );
  if (!built.ok) return false;
  const { error } = await db.from("ops_team_alerts").insert({
    ...built.row,
    voice_note_id: input.voiceNoteId ?? null,
  });
  return !error;
}
