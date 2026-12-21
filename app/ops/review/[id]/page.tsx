import Link from "next/link";
import { notFound } from "next/navigation";
import { loadQuote } from "@/lib/ops/page-data";
import QuoteReviewer from "../../_components/QuoteReviewer";

export const dynamic = "force-dynamic";

export default async function QuoteReviewPage({ params }: { params: { id: string } }) {
  const data = await loadQuote(params.id);
  if (!data) notFound();

  return (
    <div>
      <Link href={data.job ? `/ops/jobs/${data.job.id}` : "/ops"} className="text-sm font-semibold text-accent">
        ← Job folder
      </Link>
      <h1 className="mt-4 text-4xl font-bold tracking-tight">Quote review</h1>
      {data.job ? (
        <p className="mt-2 text-lg text-black/70">
          {data.job.title} · {data.job.client_name}
        </p>
      ) : null}
      <div className="mt-8">
        <QuoteReviewer quote={data.quote} />
      </div>
    </div>
  );
}
