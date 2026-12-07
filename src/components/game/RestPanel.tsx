"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FREE_NAP_COOLDOWN_MS, FREE_NAP_ENERGY, SAFE_HOUSE_REST_COOLDOWN_MS } from "@/server/catalog/recovery";
import { formatCountdown, restStatus } from "@/server/engine/hub-math";

/** Rest and nap. Used by the Safe House screen and by the couch in the Crib. The server decides what is allowed. */
export function RestPanel({
  lastRestedAt,
  show,
}: {
  lastRestedAt: number | null;
  show: (text: string) => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const rest = restStatus(lastRestedAt, now ?? 0);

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
    <>
      <article className="row-card">
        <div>
          <h3>Rest</h3>
          <div className="chips">
            <span><b>Full</b> Energy</span>
            <span>every {SAFE_HOUSE_REST_COOLDOWN_MS / 60000} min</span>
            {now !== null && <span>{rest.ready ? <b>Ready</b> : `Ready in ${formatCountdown(rest.remaining)}`}</span>}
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
    </>
  );
}
