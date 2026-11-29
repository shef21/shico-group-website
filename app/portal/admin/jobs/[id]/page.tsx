import { notFound } from "next/navigation";
import Link from "next/link";
import { inviteClient } from "@/app/portal/admin/actions";
import MethodologyPanel from "@/app/portal/admin/jobs/[id]/methodology-panel";
import StageProgress, { type ProgressStage } from "@/app/portal/admin/jobs/[id]/stage-progress";
import { jobIdSchema } from "@/lib/portal/job-input";
import type { ProposedStage } from "@/lib/portal/mock-parse";
import { createClient } from "@/lib/supabase/server";

type JobRow = {
  id: string;
  job_number: string;
  title: string;
  job_type: string;
  status: string;
  site_name: string | null;
  client_user_id: string | null;
  methodology_filename: string | null;
  methodology_path: string | null;
};

type InviteRow = {
  accepted_at: string | null;
};

type StageRow = {
  id: string;
  sort_order: number;
  name: string;
  description: string | null;
  estimated_duration: string | null;
  is_hold_point: boolean;
  hold_point_notes: string | null;
  status: string;
  completed_at: string | null;
  completed_note: string | null;
};

const ERROR_COPY: Record<string, string> = {
  invite: "Could not send the invite.",
  file: "Could not process the file.",
  stages: "Could not save the stages.",
  "not-draft": "Stages can only be saved while the job is a draft.",
  publish: "Could not publish the job.",
  progress: "Could not update the stage.",
  "not-active": "Stage progress can only be updated on an active job.",
};

export default async function AdminJobPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    error?: string;
    invited?: string;
    saved?: string;
    published?: string;
    progress?: string;
  }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const parsedId = jobIdSchema.safeParse(id);

  if (!parsedId.success) {
    notFound();
  }

  const supabase = await createClient();
  const { data: job } = await supabase
    .from("jobs")
    .select(
      "id, job_number, title, job_type, status, site_name, client_user_id, methodology_filename, methodology_path",
    )
    .eq("id", parsedId.data)
    .maybeSingle();

  if (!job) {
    notFound();
  }

  const row = job as JobRow;
  const { data: invites } = await supabase
    .from("client_invites")
    .select("accepted_at")
    .eq("job_id", row.id)
    .order("created_at", { ascending: false })
    .limit(1);

  const latestInvite = ((invites ?? []) as InviteRow[])[0] ?? null;
  const { data: stageRows } = await supabase
    .from("job_stages")
    .select(
      "id, sort_order, name, description, estimated_duration, is_hold_point, hold_point_notes, status, completed_at, completed_note",
    )
    .eq("job_id", row.id)
    .order("sort_order", { ascending: true });

  const stageRowsTyped = (stageRows ?? []) as StageRow[];
  const stages: ProposedStage[] = stageRowsTyped.map((stage) => ({
    name: stage.name,
    description: stage.description ?? "",
    estimated_duration: stage.estimated_duration,
    is_hold_point: stage.is_hold_point,
    hold_point_notes: stage.hold_point_notes,
  }));
  const progressStages: ProgressStage[] = stageRowsTyped.map((stage) => ({
    id: stage.id,
    sort_order: stage.sort_order,
    name: stage.name,
    status: stage.status,
    completed_at: stage.completed_at,
    completed_note: stage.completed_note,
  }));

  const errorCopy = query.error ? ERROR_COPY[query.error] ?? "Could not complete that request." : null;
  const hasFile = Boolean(row.methodology_path);

  return (
    <section className="w-full min-w-0 max-w-2xl space-y-10 overflow-x-hidden">
      <div>
        <div className="mb-6 h-1 w-12 bg-accent" />
        <p className="mb-2 text-sm text-black/60">{row.job_number}</p>
        <h1 className="mb-3 text-3xl font-bold tracking-tight">{row.title}</h1>
        <p className="text-base text-black/70">
          {row.job_type}
          {row.site_name ? ` · ${row.site_name}` : ""} · {row.status}
        </p>
      </div>

      {errorCopy ? (
        <p className="border border-black/10 bg-black/[0.03] px-4 py-3 text-sm" role="alert">
          {errorCopy}
        </p>
      ) : null}

      {query.invited ? (
        <p className="border border-black/10 bg-black/[0.03] px-4 py-3 text-sm">Invite recorded.</p>
      ) : null}

      {query.saved ? (
        <p className="border border-black/10 bg-black/[0.03] px-4 py-3 text-sm">Stages saved. The job stays a draft.</p>
      ) : null}

      {query.published ? (
        <p className="border border-black/10 bg-black/[0.03] px-4 py-3 text-sm">Job published.</p>
      ) : null}

      {query.progress ? (
        <p className="border border-black/10 bg-black/[0.03] px-4 py-3 text-sm">Stage updated.</p>
      ) : null}

      {row.client_user_id ? (
        <p className="text-base text-black/70">A client is linked to this job.</p>
      ) : (
        <form action={inviteClient} className="space-y-5">
          <input type="hidden" name="job_id" value={row.id} />
          <h2 className="text-xl font-semibold tracking-tight">Invite client</h2>
          <div>
            <label htmlFor="email" className="mb-2 block text-sm font-medium">
              Client email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              className="w-full border border-black/15 bg-white px-3 py-2.5 text-base outline-none ring-accent focus:ring-2"
            />
          </div>
          <div>
            <label htmlFor="full_name" className="mb-2 block text-sm font-medium">
              Client name (optional)
            </label>
            <input
              id="full_name"
              name="full_name"
              type="text"
              maxLength={120}
              className="w-full border border-black/15 bg-white px-3 py-2.5 text-base outline-none ring-accent focus:ring-2"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center rounded-sm bg-accent px-8 py-3 text-base font-semibold text-white hover:opacity-90"
          >
            Invite client
          </button>
          {latestInvite && !latestInvite.accepted_at ? (
            <p className="text-sm text-black/60">An invite is already waiting for this job.</p>
          ) : null}
        </form>
      )}

      {row.status === "active" ? (
        <StageProgress jobId={row.id} stages={progressStages} />
      ) : null}

      <MethodologyPanel
        jobId={row.id}
        status={row.status}
        filename={row.methodology_filename}
        hasFile={hasFile}
        stages={stages}
      />

      <Link href="/portal/admin" className="text-sm font-medium text-accent hover:opacity-80">
        Back to jobs
      </Link>
    </section>
  );
}
