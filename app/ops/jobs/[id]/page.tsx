import Link from "next/link";
import { notFound } from "next/navigation";
import { loadJobFolder } from "@/lib/ops/page-data";
import JobFolderTabs from "../../_components/JobFolderTabs";
import JobScanPanel from "../../_components/JobScanPanel";

export const dynamic = "force-dynamic";

export default async function JobFolderPage({ params }: { params: { id: string } }) {
  const data = await loadJobFolder(params.id);
  if (!data) notFound();

  const latestQuote =
    data.quotes.find((q) => q.doc_type === "quote") ??
    data.quotes.find((q) => q.doc_type !== "methodology") ??
    null;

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
        <JobScanPanel
          jobId={data.job.id}
          initialQuote={latestQuote}
          initialDocuments={data.documents}
        />
      </div>
      <div className="mt-8">
        <JobFolderTabs
          jobId={data.job.id}
          entries={data.entries}
          quotes={data.quotes}
          alerts={data.alerts}
          documents={data.documents}
        />
      </div>
    </div>
  );
}
