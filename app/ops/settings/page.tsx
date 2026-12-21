import { headers } from "next/headers";
import { loadSettings } from "@/lib/ops/page-data";
import RateCardManager from "../_components/RateCardManager";
import { SHICO_COMPANY_ID } from "@/lib/ops/constants";

export const dynamic = "force-dynamic";

export default async function OpsSettingsPage() {
  const data = await loadSettings();
  const host = headers().get("host");
  const proto = headers().get("x-forwarded-proto") ?? "https";
  const origin = host ? `${proto}://${host}` : "";

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-4xl font-bold tracking-tight">Rate card & devices</h1>
        <p className="mt-2 max-w-2xl text-lg text-black/70">
          Private Shico ZAR rates. Handheld recorders post audio to the voice endpoint with a server-side API key —
          the key is never shown here.
        </p>
      </div>

      <RateCardManager items={data.items} />

      <section className="border border-black/10 bg-white p-5">
        <h2 className="text-lg font-bold">ESP32-S3 V2 pocket recorder</h2>
        <dl className="mt-4 space-y-3 text-sm">
          <div>
            <dt className="font-semibold">Upload URL</dt>
            <dd className="mt-1 font-mono break-all">{origin}/api/ops/voice</dd>
          </div>
          <div>
            <dt className="font-semibold">Auth header</dt>
            <dd className="mt-1 font-mono">x-device-api-key: &lt;OPS_DEVICE_API_KEY&gt;</dd>
          </div>
          <div>
            <dt className="font-semibold">Body</dt>
            <dd className="mt-1">multipart field `audio` (webm/wav/mp3/m4a, max 25MB)</dd>
          </div>
          <div>
            <dt className="font-semibold">Company</dt>
            <dd className="mt-1 font-mono">{data.staff?.companyId ?? SHICO_COMPANY_ID}</dd>
          </div>
          <div>
            <dt className="font-semibold">Device key configured</dt>
            <dd className="mt-1">{data.flags.deviceKey ? "Yes" : "No — set OPS_DEVICE_API_KEY on the server"}</dd>
          </div>
        </dl>
        <p className="mt-4 text-sm text-black/70">
          Staff users need <code className="font-mono">app_metadata.role</code> of{" "}
          <code className="font-mono">staff</code> or <code className="font-mono">admin</code> and{" "}
          <code className="font-mono">app_metadata.company_id</code> set in Supabase Auth. Do not put roles in
          user_metadata.
        </p>
      </section>
    </div>
  );
}
