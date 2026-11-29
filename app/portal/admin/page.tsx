import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

type AdminJobRow = {
  id: string;
  job_number: string;
  title: string;
  job_type: string;
  status: string;
};

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase
    .from("jobs")
    .select("id, job_number, title, job_type, status")
    .order("created_at", { ascending: false });

  const jobs = (data ?? []) as AdminJobRow[];

  return (
    <section>
      <div className="mb-6 h-1 w-12 bg-accent" />
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="mb-2 text-3xl font-bold tracking-tight">Staff</h1>
          <p className="text-base text-black/70">Draft jobs stay hidden from clients until published later.</p>
        </div>
        <Link
          href="/portal/admin/jobs/new"
          className="inline-flex items-center justify-center rounded-sm bg-accent px-6 py-3 text-base font-semibold text-white hover:opacity-90"
        >
          New job
        </Link>
      </div>

      {error ? (
        <p className="mb-6 border border-black/10 bg-black/[0.03] px-4 py-3 text-sm" role="alert">
          Could not complete that request.
        </p>
      ) : null}

      {jobs.length === 0 ? (
        <p className="text-base text-black/70">No jobs yet.</p>
      ) : (
        <ul className="divide-y divide-black/10 border border-black/10">
          {jobs.map((job) => (
            <li key={job.id}>
              <Link
                href={`/portal/admin/jobs/${job.id}`}
                className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3 hover:bg-black/[0.02]"
              >
                <span className="font-medium">{job.title}</span>
                <span className="text-sm text-black/60">
                  {job.job_number} · {job.status}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
