import { notFound } from "next/navigation";
import Link from "next/link";
import { inviteClient } from "@/app/portal/admin/actions";
import { jobIdSchema } from "@/lib/portal/job-input";
import { createClient } from "@/lib/supabase/server";

type JobRow = {
  id: string;
  job_number: string;
  title: string;
  job_type: string;
  status: string;
  site_name: string | null;
  client_user_id: string | null;
};

type InviteRow = {
  accepted_at: string | null;
};

export default async function AdminJobPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { error?: string; invited?: string };
}) {
  const parsedId = jobIdSchema.safeParse(params.id);

  if (!parsedId.success) {
    notFound();
  }

  const supabase = createClient();
  const { data: job } = await supabase
    .from("jobs")
    .select("id, job_number, title, job_type, status, site_name, client_user_id")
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

  return (
    <section className="max-w-lg">
      <div className="mb-6 h-1 w-12 bg-accent" />
      <p className="mb-2 text-sm text-black/60">{row.job_number}</p>
      <h1 className="mb-3 text-3xl font-bold tracking-tight">{row.title}</h1>
      <p className="mb-8 text-base text-black/70">
        {row.job_type}
        {row.site_name ? ` · ${row.site_name}` : ""} · {row.status}
      </p>

      {searchParams.error ? (
        <p className="mb-6 border border-black/10 bg-black/[0.03] px-4 py-3 text-sm" role="alert">
          Could not send the invite.
        </p>
      ) : null}

      {searchParams.invited ? (
        <p className="mb-6 border border-black/10 bg-black/[0.03] px-4 py-3 text-sm">
          Invite recorded.
        </p>
      ) : null}

      {row.client_user_id ? (
        <p className="mb-8 text-base text-black/70">A client is linked to this job.</p>
      ) : (
        <form action={inviteClient} className="mb-8 space-y-5">
          <input type="hidden" name="job_id" value={row.id} />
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

      <Link href="/portal/admin" className="text-sm font-medium text-accent hover:opacity-80">
        Back to jobs
      </Link>
    </section>
  );
}
