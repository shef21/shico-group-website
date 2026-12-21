import { loadOpsHome } from "@/lib/ops/page-data";
import OpsHomeClient from "./_components/OpsHomeClient";

export const dynamic = "force-dynamic";

export default async function OpsHomePage() {
  const data = await loadOpsHome();

  return (
    <div>
      <h1 className="text-4xl font-bold tracking-tight">Live operations</h1>
      <p className="mt-2 max-w-2xl text-lg text-black/70">
        Record a walkaround, tag anything the router could not match, and watch office alerts land live.
      </p>
      {!data.flags.supabase ? (
        <p className="mt-6 rounded-sm border border-amber-200 bg-amber-50 p-4">
          Connect Supabase, run{" "}
          <code className="font-mono text-sm">supabase/migrations/20261221120000_ops_phase1.sql</code>, then sign in as
          staff.
        </p>
      ) : null}
      <div className="mt-8">
        <OpsHomeClient
          jobs={data.jobs}
          inbox={data.inbox}
          alerts={data.alerts}
          companyId={data.staff?.companyId ?? null}
          supabaseReady={data.flags.supabase}
        />
      </div>
    </div>
  );
}
