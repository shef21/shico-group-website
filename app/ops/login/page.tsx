"use client";

import { FormEvent, useState } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { staffContextFromClaims } from "@/lib/ops/claims";

export default function OpsLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const configured =
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    );

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!configured) {
      setError("Supabase public env vars are missing. Staff login cannot start.");
      return;
    }
    setBusy(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const { error: signError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (signError) {
        setError("Sign-in failed. Check the staff email and password.");
        return;
      }
      const { data } = await supabase.auth.getClaims();
      const staff = staffContextFromClaims(
        (data?.claims ?? null) as Record<string, unknown> | null
      );
      if (!staff) {
        await supabase.auth.signOut();
        setError(
          "This account is not staff. In Supabase Auth, set app_metadata.role to staff or admin and app_metadata.company_id to the Shico company UUID."
        );
        return;
      }
      window.location.assign("/ops");
    } catch {
      setError("Could not reach authentication.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-3xl font-bold tracking-tight">Staff sign-in</h1>
      <p className="mt-3 text-black/70">
        Operations Hub is locked. Client portal users cannot enter this area.
      </p>
      {!configured ? (
        <p className="mt-6 rounded-sm border border-amber-200 bg-amber-50 p-4 text-sm">
          Set <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
          <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> on the server.
        </p>
      ) : null}
      <form onSubmit={onSubmit} className="mt-8 space-y-4">
        <label className="block text-sm font-semibold">
          Email
          <input
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-sm border border-black/20 px-3 py-3 text-base"
          />
        </label>
        <label className="block text-sm font-semibold">
          Password
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-sm border border-black/20 px-3 py-3 text-base"
          />
        </label>
        {error ? (
          <p className="text-sm text-red-700" role="alert">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={busy || !configured}
          className="inline-flex w-full items-center justify-center rounded-sm bg-accent px-6 py-3 text-base font-semibold text-white disabled:opacity-50"
        >
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}
