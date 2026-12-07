"use client";

import { useEffect, useState } from "react";
import { LOCKOUT_HEAT, RISKY_HEAT, lockoutRemainingMs } from "@/server/engine/danger";

/**
 * A thin warning under the top bar when Heat is dangerous: a lockout at 85 (no jobs, fights, thefts or chop
 * work until it cools) and a caution from 70, where every risky action carries a real arrest chance.
 */
export function HeatBanner({ heat, syncedAt }: { heat: number; syncedAt: number }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  if (heat < RISKY_HEAT) return null;
  if (heat < LOCKOUT_HEAT) {
    return <div className="heat-banner warn" role="status">Heat {heat}%. The cops are watching. Risky moves can get you arrested.</div>;
  }
  const minutes = now === null ? null : Math.max(1, Math.ceil(lockoutRemainingMs(heat, syncedAt, now) / 60000));
  return (
    <div className="heat-banner lock" role="status">
      Heat {heat}%. Too hot to move: no jobs, fights, thefts or chop work.
      {minutes !== null && ` Cooling off in about ${minutes}m, or rest at the Crib.`}
    </div>
  );
}
