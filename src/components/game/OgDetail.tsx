"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MAX_OG_RANK, OG_RANKS, healCost, rankPower, trainCost, type Og } from "@/server/catalog/ogs";
import { isHealthy, type CrewMember } from "@/server/engine/crib-math";

function countdown(until: number, now: number) {
  const seconds = Math.max(0, Math.ceil((until - now) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/**
 * One crew member up close: who they are, what they do for you at each rank, and the buttons to hire, heal or
 * train them. The picture sits beside this panel (see GangScreen). The server decides every outcome.
 */
export function OgDetail({
  og,
  member,
  level,
  cash,
  full,
  onBack,
  show,
}: {
  og: Og;
  member: CrewMember | undefined;
  level: number;
  cash: number;
  full: boolean;
  onBack: () => void;
  show: (text: string) => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  async function act(action: "hire" | "heal" | "train", success: (result: Record<string, any>) => string) {
    setBusy(true);
    const response = await fetch("/api/crib", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, og: og.key }),
    });
    const result = await response.json();
    show(result.ok ? success(result) : result.reason);
    setBusy(false);
    if (result.ok) router.refresh();
  }

  const locked = !member && level < og.minLevel;
  const hurt = Boolean(member && !isHealthy(member, now));
  const rank = member?.rank ?? 1;
  const nextCost = member && rank < MAX_OG_RANK ? trainCost(og, rank + 1) : null;
  const effect = (points: number) => (og.role === "lookout" ? `-${points} raid chance` : `+${points} Defense`);

  return (
    <div className="screen og-detail">
      <div className="screen-title">
        <h1>{og.name}</h1>
        <button type="button" className="splash-toggle" onClick={onBack}>← Crew</button>
      </div>
      <p className="eyebrow">{og.role === "lookout" ? "Lookout" : "Muscle"} · {member ? (hurt ? "Hurt" : "On your crew") : locked ? `Unlocks at Level ${og.minLevel}` : "Not hired"}</p>

      <article className="card accent">
        <p>{og.blurb}</p>
        <div className="chips">
          <span><b>{effect(rankPower(og, rank))}</b> now</span>
          {member && <span>Rank {rank}/{MAX_OG_RANK}</span>}
          {hurt && member?.injuredUntil && <span className="heat">Back in {countdown(member.injuredUntil, now)}</span>}
        </div>
        {hurt && <p>Hurt OGs who take another hit in a raid do not survive it. Heal them first.</p>}
      </article>

      <article className="card">
        <p className="eyebrow">Training</p>
        {OG_RANKS.map((step) => {
          const cost = trainCost(og, step.rank);
          const done = member ? rank >= step.rank : false;
          return (
            <div className="card-row" key={step.rank}>
              <span>
                Rank {step.rank} <b>{effect(rankPower(og, step.rank))}</b>
              </span>
              <small>{done ? "Reached" : cost === null ? `$${og.price.toLocaleString()} to hire` : `$${cost.toLocaleString()}`}</small>
            </div>
          );
        })}
      </article>

      <div className="card-row">
        {member ? (
          hurt ? (
            <button className="primary-button" type="button" disabled={busy || cash < healCost(og)} onClick={() => act("heal", (result) => `${result.name} is back on his feet.`)}>
              Heal ${healCost(og).toLocaleString()}
            </button>
          ) : nextCost !== null ? (
            <button className="primary-button" type="button" disabled={busy || cash < nextCost} onClick={() => act("train", (result) => `${result.name} is now rank ${result.rank}.`)}>
              Train to rank {rank + 1} · ${nextCost.toLocaleString()}
            </button>
          ) : (
            <button className="secondary-button" type="button" disabled>Max rank</button>
          )
        ) : (
          <button className={locked ? "secondary-button" : "primary-button"} type="button" disabled={busy || locked || full || cash < og.price} onClick={() => act("hire", (result) => `${result.name} is on your crew.`)}>
            {locked ? `Level ${og.minLevel} needed` : full ? "No room. Upgrade your crib" : `Hire · $${og.price.toLocaleString()}`}
          </button>
        )}
      </div>
    </div>
  );
}
