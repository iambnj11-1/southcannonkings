"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MAX_OG_RANK, OGS, healCost, rankPower, trainCost } from "@/server/catalog/ogs";
import { isHealthy, type CrewMember } from "@/server/engine/crib-math";

export interface RiskSummary {
  defense: number;
  power: number;
  chance: number;
  lookout: number;
  muscle: number;
  slots: number;
}

function countdown(until: number, now: number) {
  const seconds = Math.max(0, Math.ceil((until - now) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function CrewPanel({
  crew,
  risk,
  level,
  cash,
  show,
  onSelect,
}: {
  crew: CrewMember[];
  risk: RiskSummary;
  level: number;
  cash: number;
  show: (text: string) => void;
  /** When given, a crew member's name opens their detail view. */
  onSelect?: (key: string) => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  async function act(body: Record<string, unknown>, success: (result: Record<string, any>) => string) {
    setBusy(true);
    const response = await fetch("/api/crib", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const result = await response.json();
    show(result.ok ? success(result) : result.reason);
    setBusy(false);
    if (result.ok) router.refresh();
  }

  const full = crew.length >= risk.slots;
  const holding = risk.defense >= risk.power;

  return (
    <>
      <article className="card accent">
        <div className="card-row">
          <div>
            <p className="eyebrow">Raid chance</p>
            <h2>{risk.chance}% <small className="per">per 3 hrs</small></h2>
          </div>
          <div className="right">
            <p className="eyebrow">Crew</p>
            <h2>{crew.length} / {risk.slots}</h2>
          </div>
        </div>
        <div className="chips">
          <span className={holding ? "good" : "heat"}><b>{risk.defense}</b> Defense vs <b>{risk.power}</b> typical raid</span>
          {risk.lookout > 0 && <span><b>-{risk.lookout}</b> chance</span>}
        </div>
      </article>

      {OGS.map((og) => {
        const member = crew.find((entry) => entry.key === og.key);
        const locked = !member && level < og.minLevel;
        const hurt = member && !isHealthy(member, now);
        const cost = hurt ? healCost(og) : og.price;
        const rank = member?.rank ?? 1;
        const power = rankPower(og, rank);
        const effect = og.role === "lookout" ? `-${power} raid chance` : `+${power} Defense`;
        const nextCost = member && rank < MAX_OG_RANK ? trainCost(og, rank + 1) : null;
        return (
          <article className={locked ? "row-card dim" : "row-card"} key={og.key}>
            <div>
              <h3>{onSelect ? <button type="button" className="og-pick" onClick={() => onSelect(og.key)}>{og.name} ›</button> : og.name}</h3>
              <div className="chips">
                <span className="role">{og.role === "lookout" ? "Lookout" : "Muscle"}</span>
                <span><b>{effect}</b></span>
                {member && <span>Rank {rank}/{MAX_OG_RANK}</span>}
                {hurt && member?.injuredUntil && <span className="heat">Hurt {countdown(member.injuredUntil, now)}</span>}
              </div>
            </div>
            {member ? (
              hurt ? (
                <button
                  className="primary-button compact"
                  type="button"
                  disabled={busy || cash < cost}
                  onClick={() => act({ action: "heal", og: og.key }, (result) => `${result.name} is back on his feet.`)}
                >
                  Heal ${cost.toLocaleString()}
                </button>
              ) : nextCost !== null ? (
                <button
                  className="primary-button compact"
                  type="button"
                  disabled={busy || cash < nextCost}
                  onClick={() => act({ action: "train", og: og.key }, (result) => `${result.name} is now rank ${result.rank}.`)}
                >
                  Train ${nextCost.toLocaleString()}
                </button>
              ) : (
                <button className="secondary-button compact" type="button" disabled>Max rank</button>
              )
            ) : (
              <button
                className={locked ? "secondary-button compact" : "primary-button compact"}
                type="button"
                disabled={busy || locked || full || cash < og.price}
                onClick={() => act({ action: "hire", og: og.key }, (result) => `${result.name} is on your crew.`)}
              >
                {locked ? `Lv ${og.minLevel}` : full ? "No room" : `$${og.price.toLocaleString()}`}
              </button>
            )}
          </article>
        );
      })}
    </>
  );
}
