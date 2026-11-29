import Link from "next/link";
import { getClientJob } from "@/lib/portal/client-jobs";
import { JOB_TYPE_LABELS, JOB_TYPES } from "@/lib/portal/job-input";

function jobTypeLabel(value: string) {
  if ((JOB_TYPES as readonly string[]).includes(value)) {
    return JOB_TYPE_LABELS[value as (typeof JOB_TYPES)[number]];
  }

  return value;
}

function stageStatusLabel(status: string) {
  if (status === "completed") {
    return "Completed";
  }

  if (status === "in_progress") {
    return "In progress";
  }

  return "Pending";
}

export default async function ClientJobPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { job, stages } = await getClientJob(id);
  const completedCount = stages.filter((stage) => stage.status === "completed").length;
  const current =
    stages.find((stage) => stage.id === job.current_stage_id) ??
    stages.find((stage) => stage.status === "in_progress") ??
    stages.find((stage) => stage.status === "pending") ??
    null;

  return (
    <section className="w-full min-w-0 max-w-2xl overflow-x-hidden">
      <div className="mb-6 h-1 w-12 bg-accent" />
      <p className="mb-2 text-sm text-black/60">{job.job_number}</p>
        <h1 className="mb-3 break-words text-3xl font-bold tracking-tight">{job.title}</h1>
      <p className="mb-8 text-base text-black/70">
        {jobTypeLabel(job.job_type)}
        {job.site_name ? ` · ${job.site_name}` : ""} ·{" "}
        {job.status === "completed" ? "Completed" : "In progress"}
      </p>

      <div className="mb-8 border border-black/10 px-4 py-4">
        <p className="text-sm text-black/60">Progress</p>
        <p className="mt-1 text-base font-medium">
          {stages.length === 0
            ? "No stages yet."
            : `${completedCount} of ${stages.length} stages completed`}
        </p>
        {current ? (
          <p className="mt-2 text-base text-black/70">Current: {current.name}</p>
        ) : null}
      </div>

      {stages.length === 0 ? (
        <p className="text-base text-black/70">No stages to show yet.</p>
      ) : (
        <ol className="space-y-4">
          {stages.map((stage, index) => {
            const isCurrent = current?.id === stage.id;

            return (
              <li
                key={stage.id}
                className={`border px-4 py-4 ${
                  isCurrent ? "border-accent" : "border-black/10"
                }`}
              >
                <p className="mb-1 text-sm text-black/60">
                  Stage {index + 1}
                  {isCurrent ? " · current" : ""}
                </p>
                <h2 className="break-words text-lg font-semibold tracking-tight">{stage.name}</h2>
                <p className="mt-1 text-sm text-black/70">{stageStatusLabel(stage.status)}</p>
                {stage.description ? (
                  <p className="mt-3 text-base text-black/80">{stage.description}</p>
                ) : null}
                {stage.estimated_duration ? (
                  <p className="mt-2 text-sm text-black/60">Duration: {stage.estimated_duration}</p>
                ) : null}
                {stage.is_hold_point ? (
                  <p className="mt-2 text-sm text-black/60">Hold point</p>
                ) : null}
                {stage.completed_at ? (
                  <p className="mt-2 text-sm text-black/60">Completed {stage.completed_at}</p>
                ) : null}
                {stage.completed_note ? (
                  <p className="mt-2 text-base text-black/80">{stage.completed_note}</p>
                ) : null}
              </li>
            );
          })}
        </ol>
      )}

      <p className="mt-10">
        <Link href="/portal/jobs" className="text-sm font-medium text-accent hover:opacity-80">
          Back to jobs
        </Link>
      </p>
    </section>
  );
}
