"use client";

import { useEffect, useState } from "react";
import { RaidReportCard } from "@/components/game/RaidReportCard";
import { formatCountdown, type RaidClock } from "@/server/engine/hub-math";
import type { RiskSummary } from "@/server/engine/crib-math";
import type { RaidReport } from "@/server/engine/raid-report";

/** The radio: how likely a raid is, how your Defense compares, when the next check is, and any raid reports. */
export function RaidWatchPanel({ risk, raid, reports }: { risk: RiskSummary; raid: RaidClock; reports: RaidReport[] }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const holding = risk.defense >= risk.power;

  return (
    <>
      <RaidReportCard reports={reports} />

      <article className="card accent">
        <div className="card-row">
          <div>
            <p className="eyebrow">Raid chance</p>
            <h2>{risk.chance}% <small className="per">per 3 hrs</small></h2>
          </div>
          <div className="right">
            <p className="eyebrow">Next check</p>
            <h2>
              {raid.kind === "countdown" ? (now === null ? "…" : formatCountdown(raid.at - now)) : raid.kind === "grace" ? `Lv ${raid.level}` : "Soon"}
            </h2>
          </div>
        </div>
        <div className="chips">
          <span className={holding ? "good" : "heat"}><b>{risk.defense}</b> Defense vs <b>{risk.power}</b> typical raid</span>
          {risk.lookout > 0 && <span><b>-{risk.lookout}</b> chance from lookouts</span>}
        </div>
        {raid.kind === "grace" && <p>Raids begin at Level {raid.level}.</p>}
      </article>

      <p className="screen-note">Security, muscle and armor raise Defense. Lookouts cut the chance. Bank cash is never raided.</p>
    </>
  );
}
