"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FIGHT_ENERGY_COST, FIGHT_MIN_HEALTH, RIVALS } from "@/server/catalog/fights";
import { useToast } from "@/components/shared/useToast";

export function FightScreen({
  crewNote = null,
  odds,
  level,
  health,
}: {
  /** What your muscle adds to the odds, or null when they add nothing. */
  crewNote?: string | null;
  /** Win chance per rival key, worked out on the server from stats and gear. */
  odds: Record<string, number>;
  level: number;
  health: number;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const { toast, show } = useToast();
  const hurt = health < FIGHT_MIN_HEALTH;

  async function fight(rival: string) {
    setBusy(true);
    const response = await fetch("/api/fight", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rival }),
    });
    const result = await response.json();
    show(
      result.ok
        ? result.won
          ? `VICTORY over ${result.rival}. +$${result.payout}, +${result.xpGain} XP, −${result.healthLoss} Health.`
          : `Beaten by ${result.rival}. −${result.healthLoss} Health, +${result.xpGain} XP.`
        : result.reason,
    );
    setBusy(false);
    if (result.ok) router.refresh();
  }

  return (
    <div className="screen">
      <div className="screen-title">
        <h1>Fight</h1>
        <p className="eyebrow">{hurt ? "Too hurt · rest first" : `${FIGHT_ENERGY_COST} Energy each`}</p>
      </div>
      {crewNote && <p className="screen-note">{crewNote}</p>}

      {RIVALS.map((rival) => {
        const locked = level < rival.minLevel;
        return (
          <article className={locked ? "row-card dim" : "row-card"} key={rival.key}>
            <div>
              <h3>{rival.name}</h3>
              <div className="chips">
                {locked ? (
                  <span>Unlocks at Level {rival.minLevel}</span>
                ) : (
                  <>
                    <span><b>{odds[rival.key]}%</b> win</span>
                    <span><b>${rival.payout.toLocaleString()}</b></span>
                    <span className="heat"><b>+{rival.heat}</b> Heat</span>
                  </>
                )}
              </div>
            </div>
            <button
              className="primary-button compact"
              type="button"
              disabled={busy || locked || hurt}
              onClick={() => fight(rival.key)}
            >
              {locked ? "Locked" : "Fight"}
            </button>
          </article>
        );
      })}
      {toast}
    </div>
  );
}
