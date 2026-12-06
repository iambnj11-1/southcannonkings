"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import { FREE_NAP_COOLDOWN_MS, FREE_NAP_ENERGY, SAFE_HOUSE_REST_COOLDOWN_MS } from "@/server/catalog/recovery";
import { useToast } from "@/components/shared/useToast";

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
  const [busy, setBusy] = useState(false);
  const { toast, show } = useToast();

  async function recover(kind: "safe-house" | "nap") {
    setBusy(true);
    const response = await fetch("/api/recovery", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind }),
    });
    const result = await response.json();
    show(result.ok ? "Recovery complete. Energy is ready." : result.reason);
    setBusy(false);
    if (result.ok) router.refresh();
  }

  return (
    <div className="screen">
      <div className="screen-title">
        <h1>Safe House</h1>
        <p className="eyebrow">Energy {energy} / {maxEnergy}</p>
      </div>

      <article className="row-card">
        <div>
          <h3>Rest</h3>
          <div className="chips">
            <span><b>Full</b> Energy</span>
            <span>every {SAFE_HOUSE_REST_COOLDOWN_MS / 60000} min</span>
          </div>
        </div>
        <button className="primary-button compact" type="button" disabled={busy} onClick={() => recover("safe-house")}>
          Rest
        </button>
      </article>

      <article className="row-card">
        <div>
          <h3>Take a nap</h3>
          <div className="chips">
            <span><b>+{FREE_NAP_ENERGY}</b> Energy</span>
            <span>every {FREE_NAP_COOLDOWN_MS / 60000} min</span>
          </div>
        </div>
        <button className="secondary-button compact" type="button" disabled={busy} onClick={() => recover("nap")}>
          Nap
        </button>
      </article>

      <article className="row-card">
        <div>
          <h3>Cannon Corner</h3>
          <div className="chips">
            <span>Food and supplies, no cooldown</span>
          </div>
        </div>
        <Link className="btn-link" href="/cannon-corner">Open</Link>
      </article>

      {lastRestedAt ? <p className="screen-note">Last recovery {new Date(lastRestedAt).toLocaleTimeString()}</p> : null}
      {toast}
    </div>
  );
}
