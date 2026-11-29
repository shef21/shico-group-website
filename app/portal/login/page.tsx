import Link from "next/link";
import { getSupabasePublicEnv } from "@/lib/supabase/public-env";
import { signIn } from "./actions";

const ERROR_MESSAGES: Record<string, string> = {
  credentials: "Could not sign in. Check your email and password.",
  missing: "Enter your email and password.",
  config: "The portal is not configured yet.",
  callback: "Sign-in could not be completed. Ask Shico staff for a new link.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const configured = Boolean(getSupabasePublicEnv());
  const errorMessage = error
    ? ERROR_MESSAGES[error] ?? ERROR_MESSAGES.credentials
    : configured
      ? null
      : ERROR_MESSAGES.config;

  return (
    <section className="max-w-md">
      <div className="mb-6 h-1 w-12 bg-accent" />
      <h1 className="mb-3 text-3xl font-bold tracking-tight">Sign in</h1>
      <p className="mb-8 text-base text-black/70">
        Use the email and password from your Shico invite.
      </p>

      {errorMessage ? (
        <p className="mb-6 border border-black/10 bg-black/[0.03] px-4 py-3 text-sm" role="alert">
          {errorMessage}
        </p>
      ) : null}

      <form action={signIn} className="space-y-5">
        <div>
          <label htmlFor="email" className="mb-2 block text-sm font-medium">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            disabled={!configured}
            className="w-full border border-black/15 bg-white px-3 py-2.5 text-base outline-none ring-accent focus:ring-2 disabled:cursor-not-allowed disabled:bg-black/[0.03]"
          />
        </div>
        <div>
          <label htmlFor="password" className="mb-2 block text-sm font-medium">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            disabled={!configured}
            className="w-full border border-black/15 bg-white px-3 py-2.5 text-base outline-none ring-accent focus:ring-2 disabled:cursor-not-allowed disabled:bg-black/[0.03]"
          />
        </div>
        <button
          type="submit"
          disabled={!configured}
          className="inline-flex items-center justify-center rounded-sm bg-accent px-8 py-3 text-base font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Sign in
        </button>
      </form>

      <p className="mt-8 text-sm text-black/70">
        <Link href="/portal/privacy" className="font-medium text-accent hover:opacity-80">
          Privacy notice
        </Link>
      </p>
    </section>
  );
}
