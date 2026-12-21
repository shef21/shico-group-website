import Link from "next/link";
import { notFound } from "next/navigation";
import { loadJobFolder } from "@/lib/ops/page-data";
import JobFolderTabs from "../../_components/JobFolderTabs";

export const dynamic = "force-dynamic";

export default async function JobFolderPage({ params }: { params: { id: string } }) {
  const data = await loadJobFolder(params.id);
  if (!data) notFound();

  return (
    <div>
      <Link href="/ops" className="text-sm font-semibold text-accent">
        ← Live feed
      </Link>
      <h1 className="mt-4 text-4xl font-bold tracking-tight">{data.job.title}</h1>
      <p className="mt-2 text-lg text-black/70">
        {data.job.client_name} · {data.job.suburb_or_site}
      </p>
      <div className="mt-8">
        <JobFolderTabs
          jobId={data.job.id}
          entries={data.entries}
          quotes={data.quotes}
          alerts={data.alerts}
        />
      </div>
    </div>
  );
}
