"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import { FREE_NAP_COOLDOWN_MS, SAFE_HOUSE_REST_COOLDOWN_MS } from "@/server/catalog/recovery";

export function SafeHouse({
  energy,
  maxEnergy,
  lastRestedAt,
}: {
  energy: number;
  maxEnergy: number;
  lastRestedAt: number | null;
}) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function recover(kind: "safe-house" | "nap") {
    setBusy(true);
    setMessage("");
    const response = await fetch("/api/recovery", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind }),
    });
    const result = await response.json();
    setMessage(result.ok ? "Recovery complete. Energy is ready." : result.reason);
    setBusy(false);
    if (result.ok) router.refresh();
  }

  return (
    <div className="detail-page">
      <header className="detail-header">
        <div>
          <p className="eyebrow">South Cannon · Interior</p>
          <h1>Safe House</h1>
        </div>
        <div className="energy-meter">
          <span>Energy</span>
          <strong>{energy} / {maxEnergy}</strong>
        </div>
      </header>
      <div className="safe-house-grid">
        <section className="safe-house-card">
          <p className="eyebrow">Full recovery</p>
          <h2>Safe House Rest</h2>
          <p>Restore full Energy and reset recovery status. Available once every {SAFE_HOUSE_REST_COOLDOWN_MS / 60000} minutes.</p>
          <button className="primary-button" type="button" onClick={() => recover("safe-house")} disabled={busy}>
            Rest
          </button>
        </section>
        <section className="safe-house-card fallback">
          <p className="eyebrow">Free fallback</p>
          <h2>Close your eyes</h2>
          <p>Take a short nap for +15 Energy. This action has its own {FREE_NAP_COOLDOWN_MS / 60000}-minute cooldown.</p>
          <button className="secondary-button" type="button" onClick={() => recover("nap")} disabled={busy}>
            Take a nap
          </button>
        </section>
        <section className="safe-house-card fallback">
          <p className="eyebrow">Paid recovery</p>
          <h2>Cannon Corner</h2>
          <p>Buy food or supplies without a Safe House cooldown.</p>
          <Link className="secondary-button" href="/cannon-corner">Open Cannon Corner</Link>
        </section>
      </div>
      {lastRestedAt && <p className="last-rest">Last recovery: {new Date(lastRestedAt).toLocaleTimeString()}</p>}
      {message && <p className="form-error" role="status">{message}</p>}
    </div>
  );
}
