"use client";

import { useEffect, useState } from "react";
import { projectEnergy } from "@/server/engine/energy-math";

function format(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Live Energy value with a countdown to the next point. The server stays authoritative. */
export function EnergyStat({ energy, maxEnergy, syncedAt }: { energy: number; maxEnergy: number; syncedAt: number }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const state = projectEnergy(energy, maxEnergy, syncedAt, now ?? syncedAt);

  return (
    <>
      <strong>{state.energy} / {maxEnergy}</strong>
      {now !== null && (
        <small className="recovery-timer regen">
          {state.nextTickAt === null ? "Full" : `+1 in ${format(state.nextTickAt - now)}`}
        </small>
      )}
    </>
  );
}
