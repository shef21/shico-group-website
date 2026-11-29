import { requirePortalUser } from "@/lib/portal/auth";

export default async function JobsPage() {
  await requirePortalUser();

  return (
    <section>
      <div className="mb-6 h-1 w-12 bg-accent" />
      <h1 className="mb-3 text-3xl font-bold tracking-tight">Your jobs</h1>
      <p className="text-base text-black/70">
        Job progress will show here once a job is published for you.
      </p>
    </section>
  );
}
