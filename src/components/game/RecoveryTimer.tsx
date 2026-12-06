"use client";

import { useEffect, useState } from "react";
import { SAFE_HOUSE_REST_COOLDOWN_MS } from "@/server/catalog/recovery";

function format(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Shows when the Safe House rest is available again. The server stays authoritative. */
export function RecoveryTimer({ lastRestedAt }: { lastRestedAt: number | null }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  if (now === null) return null;

  const remaining = lastRestedAt ? lastRestedAt + SAFE_HOUSE_REST_COOLDOWN_MS - now : 0;
  const ready = remaining <= 0;

  return (
    <small className={ready ? "recovery-timer ready" : "recovery-timer"}>
      {ready ? "Rest ready" : `Rest in ${format(remaining)}`}
    </small>
  );
}
