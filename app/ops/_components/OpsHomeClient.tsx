"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import VoiceRecorder from "./VoiceRecorder";
import NeedsTagInbox from "./NeedsTagInbox";
import AlertsFeed from "./AlertsFeed";
import CreateJobForm from "./CreateJobForm";
import type { OpsAlert, OpsJob, OpsVoiceNote } from "@/lib/ops/types";

export default function OpsHomeClient({
  jobs,
  inbox,
  alerts,
  companyId,
  supabaseReady,
}: {
  jobs: OpsJob[];
  inbox: OpsVoiceNote[];
  alerts: OpsAlert[];
  companyId: string | null;
  supabaseReady: boolean;
}) {
  const router = useRouter();
  const refresh = () => router.refresh();

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-6">
        <VoiceRecorder onUploaded={refresh} />
        <NeedsTagInbox inbox={inbox} jobs={jobs} onAssigned={refresh} />
        <CreateJobForm onCreated={refresh} />
      </div>
      <div className="space-y-6">
        <AlertsFeed initialAlerts={alerts} companyId={companyId} supabaseReady={supabaseReady} />
        <section className="rounded-sm border border-black/10 bg-white p-5">
          <h2 className="text-lg font-bold">Job folders</h2>
          {jobs.length === 0 ? (
            <p className="mt-3 text-sm text-black/60">Create a job so recordings have a home.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {jobs.map((job) => (
                <li key={job.id}>
                  <Link href={`/ops/jobs/${job.id}`} className="font-semibold hover:text-accent">
                    {job.title}
                    <span className="block text-sm font-normal text-black/60">
                      {job.client_name} · {job.suburb_or_site}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
