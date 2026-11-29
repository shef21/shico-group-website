import { redirectPortalHome, requirePortalUser } from "@/lib/portal/auth";
import { getSupabasePublicEnv } from "@/lib/supabase/public-env";
import MfaForm from "./mfa-form";

export default async function MfaPage() {
  const user = await requirePortalUser();

  if (user.aal === "aal2") {
    redirectPortalHome(user);
  }

  const configured = Boolean(getSupabasePublicEnv());

  return (
    <section className="max-w-md">
      <div className="mb-6 h-1 w-12 bg-accent" />
      <h1 className="mb-3 text-3xl font-bold tracking-tight">
        Authenticator app
      </h1>
      <p className="mb-8 text-base text-black/70">
        Confirm a one-time code from your authenticator app. Staff are only
        made admin after this step is verified.
      </p>
      {configured ? (
        <MfaForm />
      ) : (
        <p className="border border-black/10 bg-black/[0.03] px-4 py-3 text-sm" role="alert">
          The portal is not configured yet.
        </p>
      )}
    </section>
  );
}
