import { createJob } from "@/app/portal/admin/actions";
import { JOB_TYPES } from "@/lib/portal/job-input";

const JOB_TYPE_LABELS: Record<(typeof JOB_TYPES)[number], string> = {
  epoxy: "Epoxy flooring",
  waterproofing: "Roof waterproofing",
  tender: "Construction tender",
  other: "Other",
};

export default function NewJobPage({
  searchParams,
}: {
  searchParams: { error?: string };
}) {
  return (
    <section className="max-w-md">
      <div className="mb-6 h-1 w-12 bg-accent" />
      <h1 className="mb-3 text-3xl font-bold tracking-tight">New job</h1>
      <p className="mb-8 text-base text-black/70">
        The job number is created on the server. The job stays a draft.
      </p>

      {searchParams.error ? (
        <p className="mb-6 border border-black/10 bg-black/[0.03] px-4 py-3 text-sm" role="alert">
          Could not create the job.
        </p>
      ) : null}

      <form action={createJob} className="space-y-5">
        <div>
          <label htmlFor="title" className="mb-2 block text-sm font-medium">
            Title
          </label>
          <input
            id="title"
            name="title"
            type="text"
            required
            maxLength={200}
            className="w-full border border-black/15 bg-white px-3 py-2.5 text-base outline-none ring-accent focus:ring-2"
          />
        </div>
        <div>
          <label htmlFor="job_type" className="mb-2 block text-sm font-medium">
            Type
          </label>
          <select
            id="job_type"
            name="job_type"
            required
            className="w-full border border-black/15 bg-white px-3 py-2.5 text-base outline-none ring-accent focus:ring-2"
            defaultValue=""
          >
            <option value="" disabled>
              Select a type
            </option>
            {JOB_TYPES.map((type) => (
              <option key={type} value={type}>
                {JOB_TYPE_LABELS[type]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="site_name" className="mb-2 block text-sm font-medium">
            Site name (optional)
          </label>
          <input
            id="site_name"
            name="site_name"
            type="text"
            maxLength={120}
            className="w-full border border-black/15 bg-white px-3 py-2.5 text-base outline-none ring-accent focus:ring-2"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center justify-center rounded-sm bg-accent px-8 py-3 text-base font-semibold text-white hover:opacity-90"
        >
          Create job
        </button>
      </form>
    </section>
  );
}
