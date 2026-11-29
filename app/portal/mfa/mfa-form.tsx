"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function MfaForm() {
  const [factorId, setFactorId] = useState("");
  const [qr, setQr] = useState("");
  const [secret, setSecret] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function prepareFactor() {
      try {
        const supabase = createClient();
        const factors = await supabase.auth.mfa.listFactors();

        if (factors.error) {
          throw factors.error;
        }

        const verified = factors.data.totp[0];
        if (verified) {
          if (!cancelled) {
            setFactorId(verified.id);
            setLoading(false);
          }
          return;
        }

        const unverified = (factors.data.all ?? []).filter(
          (factor) =>
            factor.factor_type === "totp" && factor.status === "unverified",
        );

        for (const factor of unverified) {
          await supabase.auth.mfa.unenroll({ factorId: factor.id });
        }

        const enrolled = await supabase.auth.mfa.enroll({
          factorType: "totp",
          friendlyName: "Shico portal",
        });

        if (enrolled.error || !enrolled.data.totp) {
          throw enrolled.error ?? new Error("enroll failed");
        }

        if (!cancelled) {
          setFactorId(enrolled.data.id);
          setQr(enrolled.data.totp.qr_code);
          setSecret(enrolled.data.totp.secret);
          setLoading(false);
        }
      } catch {
        if (!cancelled) {
          setError("Could not start authenticator setup.");
          setLoading(false);
        }
      }
    }

    void prepareFactor();

    return () => {
      cancelled = true;
    };
  }, []);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    try {
      const supabase = createClient();
      const challenge = await supabase.auth.mfa.challenge({ factorId });

      if (challenge.error) {
        setError("Could not verify that code.");
        return;
      }

      const verified = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challenge.data.id,
        code,
      });

      if (verified.error) {
        setError("Could not verify that code.");
        return;
      }

      window.location.assign("/portal/admin");
    } catch {
      setError("Could not verify that code.");
    }
  }

  if (loading) {
    return <p className="text-sm text-black/70">Preparing authenticator setup.</p>;
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {qr ? (
        <div>
          <p className="mb-3 text-sm text-black/70">
            Scan this code in your authenticator app, then enter the 6-digit
            code.
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt="Authenticator QR code" className="mb-3 h-40 w-40" />
          {secret ? (
            <p className="break-all text-xs text-black/60">
              Or enter this key: {secret}
            </p>
          ) : null}
        </div>
      ) : (
        <p className="text-sm text-black/70">
          Enter the 6-digit code from your authenticator app.
        </p>
      )}

      {error ? (
        <p className="border border-black/10 bg-black/[0.03] px-4 py-3 text-sm" role="alert">
          {error}
        </p>
      ) : null}

      <div>
        <label htmlFor="totp" className="mb-2 block text-sm font-medium">
          Authenticator code
        </label>
        <input
          id="totp"
          name="totp"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          value={code}
          onChange={(event) => setCode(event.target.value.trim())}
          required
          className="w-full border border-black/15 bg-white px-3 py-2.5 text-base outline-none ring-accent focus:ring-2"
        />
      </div>
      <button
        type="submit"
        className="inline-flex items-center justify-center rounded-sm bg-accent px-8 py-3 text-base font-semibold text-white transition-opacity hover:opacity-90"
      >
        Continue
      </button>
    </form>
  );
}
