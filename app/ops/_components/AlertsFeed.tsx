"use client";

import { useEffect, useState } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import type { OpsAlert } from "@/lib/ops/types";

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
          event: "INSERT",
          schema: "public",
          table: "ops_team_alerts",
          filter: `company_id=eq.${companyId}`,
        },
        (payload) => {
          setAlerts((current) => [payload.new as OpsAlert, ...current].slice(0, 40));
        }
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [companyId, supabaseReady]);

  async function markRead(id: string) {
    setAlerts((current) => current.map((a) => (a.id === id ? { ...a, is_read: true } : a)));
    await fetch(`/api/ops/alerts/${id}/read`, { method: "POST" });
  }

  return (
    <section className="rounded-sm border border-black/10 bg-white p-5">
      <h2 className="text-lg font-bold">Live team alerts</h2>
      <p className="mt-1 text-sm text-black/70">Pushes onto this screen as soon as a site note lands.</p>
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
                  <p className="text-xs font-semibold uppercase tracking-wide">{alert.severity}</p>
                  <p className="mt-1 text-base">{alert.message}</p>
                </div>
                {!alert.is_read ? (
                  <button
                    type="button"
                    onClick={() => void markRead(alert.id)}
                    className="shrink-0 text-sm font-semibold text-accent"
                  >
                    Mark read
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
