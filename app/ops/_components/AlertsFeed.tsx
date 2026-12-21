"use client";

import { useEffect, useMemo, useState } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import type { AlertSeverity, OpsAlert } from "@/lib/ops/types";

export default function AlertsFeed({
  initialAlerts,
  companyId,
  supabaseReady,
}: {
  initialAlerts: OpsAlert[];
  companyId: string | null;
  supabaseReady: boolean;
}) {
  const [alerts, setAlerts] = useState(initialAlerts);
  const [realtimeOk, setRealtimeOk] = useState(false);
  const [message, setMessage] = useState("");
  const [severity, setSeverity] = useState<AlertSeverity>("warning");
  const [busy, setBusy] = useState(false);
  const unread = useMemo(() => alerts.filter((a) => !a.is_read).length, [alerts]);

  useEffect(() => {
    setAlerts(initialAlerts);
  }, [initialAlerts]);

  useEffect(() => {
    if (!supabaseReady || !companyId) return;
    const supabase = createBrowserSupabaseClient();
    const channel = supabase
      .channel("ops-team-alerts")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "ops_team_alerts",
          filter: `company_id=eq.${companyId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            setAlerts((current) => [payload.new as OpsAlert, ...current].slice(0, 40));
          }
          if (payload.eventType === "UPDATE") {
            const next = payload.new as OpsAlert;
            setAlerts((current) => current.map((a) => (a.id === next.id ? next : a)));
          }
        }
      )
      .subscribe((status) => {
        setRealtimeOk(status === "SUBSCRIBED");
      });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [companyId, supabaseReady]);

  useEffect(() => {
    if (realtimeOk) return;
    let cancelled = false;
    async function poll() {
      try {
        const res = await fetch("/api/ops/alerts");
        const data = (await res.json()) as { alerts?: OpsAlert[] };
        if (!cancelled && res.ok && Array.isArray(data.alerts)) {
          setAlerts(data.alerts);
        }
      } catch {
        // keep current list
      }
    }
    const id = setInterval(() => void poll(), 15000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [realtimeOk]);

  async function markDone(id: string) {
    setAlerts((current) => current.map((a) => (a.id === id ? { ...a, is_read: true } : a)));
    await fetch(`/api/ops/alerts/${id}/read`, { method: "POST" });
  }

  async function postAlert() {
    const text = message.trim();
    if (text.length < 3) return;
    setBusy(true);
    try {
      const res = await fetch("/api/ops/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, severity }),
      });
      const data = (await res.json()) as { alert?: OpsAlert };
      if (res.ok && data.alert) {
        setAlerts((current) => [data.alert!, ...current].slice(0, 40));
        setMessage("");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-sm border border-black/10 bg-white p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Live team alerts</h2>
        {unread > 0 ? (
          <span className="rounded-full bg-accent px-3 py-1 text-sm font-bold text-white">{unread} new</span>
        ) : (
          <span className="text-sm text-black/50">All caught up</span>
        )}
      </div>
      <p className="mt-1 text-sm text-black/70">
        {realtimeOk ? "Live." : "Refreshing every 15 seconds."} Tap Mark Done when the office has handled it.
      </p>

      <form
        className="mt-4 flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          void postAlert();
        }}
      >
        <input
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Site alert for the office"
          className="flex-1 rounded-sm border border-black/20 px-3 py-2"
          maxLength={2000}
        />
        <select
          value={severity}
          onChange={(e) => setSeverity(e.target.value as AlertSeverity)}
          className="rounded-sm border border-black/20 px-3 py-2"
        >
          <option value="info">Info</option>
          <option value="warning">Warning</option>
          <option value="urgent">Urgent</option>
        </select>
        <button
          type="submit"
          disabled={busy || message.trim().length < 3}
          className="rounded-sm bg-black px-4 py-2 font-semibold text-white disabled:opacity-50"
        >
          Send
        </button>
      </form>

      {alerts.length === 0 ? (
        <p className="mt-4 text-sm text-black/60">No alerts yet.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {alerts.map((alert) => (
            <li
              key={alert.id}
              className={`border p-4 ${
                alert.severity === "urgent"
                  ? "border-red-300 bg-red-50"
                  : alert.severity === "warning"
                    ? "border-amber-300 bg-amber-50"
                    : "border-black/10"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span
                    className={`inline-block rounded-sm px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${
                      alert.severity === "urgent"
                        ? "bg-red-700 text-white"
                        : alert.severity === "warning"
                          ? "bg-amber-700 text-white"
                          : "bg-black/10 text-black"
                    }`}
                  >
                    {alert.severity}
                  </span>
                  <p className="mt-1 text-base">{alert.message}</p>
                </div>
                {!alert.is_read ? (
                  <button
                    type="button"
                    onClick={() => void markDone(alert.id)}
                    className="shrink-0 rounded-sm bg-black px-3 py-2 text-sm font-semibold text-white"
                  >
                    Mark Done
                  </button>
                ) : (
                  <p className="shrink-0 text-xs font-semibold uppercase text-black/40">Done</p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
