"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useToast } from "@/components/shared/useToast";
import { bailCost } from "@/server/engine/danger";

function format(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Jail: when you walk out, what bail costs, and the button to pay it. The server decides everything. */
export function JailScreen({ until, level, cash, arrests }: { until: number; level: number; cash: number; arrests: number }) {
  const router = useRouter();
  const { toast, show } = useToast();
  const [now, setNow] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const remaining = now === null ? 0 : Math.max(0, until - now);
  const jailed = until > 0 && (now === null || remaining > 0);
  const cost = bailCost(remaining, level);

  async function bail() {
    setBusy(true);
    const response = await fetch("/api/jail", { method: "POST" });
    const body = (await response.json().catch(() => ({}))) as { ok?: boolean; reason?: string; cost?: number };
    setBusy(false);
    show(body.ok ? `Paid $${(body.cost ?? 0).toLocaleString()} bail. You are free.` : (body.reason ?? "Could not post bail."));
    if (body.ok) router.refresh();
  }

  return (
    <div className="screen">
      <div className="screen-title">
        <h1>Jail</h1>
        <p className="eyebrow">{arrests} {arrests === 1 ? "arrest" : "arrests"} on record</p>
      </div>
      {jailed ? (
        <article className="card accent">
          <p className="eyebrow">Doing time</p>
          <h2>{now === null ? "…" : format(remaining)}</h2>
          <p>You cannot work, fight or steal until you are out. The Crib and the Lab stay open. Wait it out, or pay bail now.</p>
          <div className="card-row">
            <span className="chips"><span className={cash >= cost ? "good" : "heat"}><b>${cost.toLocaleString()}</b> bail</span></span>
            <button type="button" className="primary-button" disabled={busy || now === null || cash < cost} onClick={bail}>Pay bail</button>
          </div>
        </article>
      ) : (
        <article className="card">
          <p className="eyebrow">Free</p>
          <h2>You are not in Jail</h2>
          <p>Stay under 70% Heat. Arrests start there, and the odds climb every point.</p>
        </article>
      )}
      {toast}
    </div>
  );
}
