import Link from "next/link";
import { listClientJobs } from "@/lib/portal/client-jobs";
import { JOB_TYPE_LABELS, JOB_TYPES } from "@/lib/portal/job-input";

function jobTypeLabel(value: string) {
  if ((JOB_TYPES as readonly string[]).includes(value)) {
    return JOB_TYPE_LABELS[value as (typeof JOB_TYPES)[number]];
  }

  return value;
}

function statusLabel(status: string) {
  return status === "completed" ? "Completed" : "In progress";
}

export default async function JobsPage() {
  const jobs = await listClientJobs();

  return (
    <section>
      <div className="mb-6 h-1 w-12 bg-accent" />
      <h1 className="mb-3 text-3xl font-bold tracking-tight">Your jobs</h1>
      <p className="mb-8 text-base text-black/70">
        Published jobs linked to this login. Drafts are not shown.
      </p>

      {jobs.length === 0 ? (
        <p className="text-base text-black/70">No published jobs yet.</p>
      ) : (
        <ul className="divide-y divide-black/10 border border-black/10">
          {jobs.map((job) => (
            <li key={job.id}>
              <Link
                href={`/portal/jobs/${job.id}`}
                className="flex flex-col gap-1 px-4 py-4 hover:bg-black/[0.02] sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
              >
                <span className="font-medium">{job.title}</span>
                <span className="text-sm text-black/60">
                  {job.job_number} · {jobTypeLabel(job.job_type)} · {statusLabel(job.status)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
