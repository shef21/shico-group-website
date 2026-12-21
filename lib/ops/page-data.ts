import "server-only";

import { requireOpsStaff } from "./auth";
import { getOpsDb } from "./db";
import type {
  OpsAlert,
  OpsDocument,
  OpsJob,
  OpsJobEntry,
  OpsQuote,
  OpsRateCardItem,
  OpsVoiceNote,
} from "./types";
import { isDeviceKeyConfigured, isOpenAiConfigured } from "./flags";
import { isSupabaseConfigured } from "@/lib/supabase/keys";

export type OpsConfigFlags = {
  supabase: boolean;
  openai: boolean;
  deviceKey: boolean;
};

export function getOpsConfigFlags(): OpsConfigFlags {
  return {
    supabase: isSupabaseConfigured(),
    openai: isOpenAiConfigured(),
    deviceKey: isDeviceKeyConfigured(),
  };
}

export async function loadOpsHome() {
  const flags = getOpsConfigFlags();
  if (!flags.supabase) {
    return { flags, staff: null, jobs: [] as OpsJob[], inbox: [] as OpsVoiceNote[], alerts: [] as OpsAlert[] };
  }
  const auth = await requireOpsStaff();
  if (!auth.ok) {
    return { flags, staff: null, jobs: [] as OpsJob[], inbox: [] as OpsVoiceNote[], alerts: [] as OpsAlert[] };
  }
  const db = await getOpsDb(auth.context);
  const [jobsRes, inboxRes, alertsRes] = await Promise.all([
    db.from("ops_jobs").select("*").eq("company_id", auth.context.companyId).order("created_at", { ascending: false }),
    db
      .from("ops_voice_notes")
      .select("*")
      .eq("company_id", auth.context.companyId)
      .eq("routing_status", "needs_tag")
      .order("created_at", { ascending: false }),
    db
      .from("ops_team_alerts")
      .select("*")
      .eq("company_id", auth.context.companyId)
      .order("created_at", { ascending: false })
      .limit(40),
  ]);
  return {
    flags,
    staff: auth.context,
    jobs: (jobsRes.data ?? []) as OpsJob[],
    inbox: (inboxRes.data ?? []) as OpsVoiceNote[],
    alerts: (alertsRes.data ?? []) as OpsAlert[],
  };
}

export async function loadJobFolder(jobId: string) {
  const flags = getOpsConfigFlags();
  const auth = await requireOpsStaff();
  if (!auth.ok) return null;
  const db = await getOpsDb(auth.context);
  const { data: job } = await db
    .from("ops_jobs")
    .select("*")
    .eq("id", jobId)
    .eq("company_id", auth.context.companyId)
    .maybeSingle();
  if (!job) return null;
  const [entries, quotes, alerts, documents] = await Promise.all([
    db.from("ops_job_entries").select("*").eq("job_id", jobId).eq("company_id", auth.context.companyId).order("created_at", { ascending: false }),
    db.from("ops_quotes_and_docs").select("*").eq("job_id", jobId).eq("company_id", auth.context.companyId).order("created_at", { ascending: false }),
    db.from("ops_team_alerts").select("*").eq("job_id", jobId).eq("company_id", auth.context.companyId).order("created_at", { ascending: false }),
    db.from("ops_documents").select("*").eq("job_id", jobId).eq("company_id", auth.context.companyId).order("created_at", { ascending: false }),
  ]);
  return {
    flags,
    staff: auth.context,
    job: job as OpsJob,
    entries: (entries.data ?? []) as OpsJobEntry[],
    quotes: (quotes.data ?? []) as OpsQuote[],
    alerts: (alerts.data ?? []) as OpsAlert[],
    documents: (documents.data ?? []) as OpsDocument[],
  };
}

export async function loadQuote(quoteId: string) {
  const auth = await requireOpsStaff();
  if (!auth.ok) return null;
  const db = await getOpsDb(auth.context);
  const { data: quote } = await db
    .from("ops_quotes_and_docs")
    .select("*")
    .eq("id", quoteId)
    .eq("company_id", auth.context.companyId)
    .maybeSingle();
  if (!quote) return null;
  const { data: job } = await db
    .from("ops_jobs")
    .select("*")
    .eq("id", quote.job_id)
    .eq("company_id", auth.context.companyId)
    .maybeSingle();
  return {
    flags: getOpsConfigFlags(),
    staff: auth.context,
    quote: quote as OpsQuote,
    job: (job ?? null) as OpsJob | null,
  };
}

export async function loadSettings() {
  const flags = getOpsConfigFlags();
  if (!flags.supabase) {
    return { flags, staff: null, items: [] as OpsRateCardItem[] };
  }
  const auth = await requireOpsStaff();
  if (!auth.ok) return { flags, staff: null, items: [] as OpsRateCardItem[] };
  const db = await getOpsDb(auth.context);
  const { data } = await db
    .from("ops_rate_card_items")
    .select("*")
    .eq("company_id", auth.context.companyId)
    .order("item_name");
  return { flags, staff: auth.context, items: (data ?? []) as OpsRateCardItem[] };
}
