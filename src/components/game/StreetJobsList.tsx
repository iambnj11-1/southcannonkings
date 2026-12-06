"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { STREET_JOBS, TIERS, findTier } from "@/server/catalog/jobs";

export function StreetJobsList({
  onMessage,
  odds,
  level,
}: {
  onMessage: (text: string) => void;
  odds: Record<string, number>;
  level: number;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const topUnlocked = TIERS.filter((entry) => level >= entry.minLevel).at(-1)!.tier;
  const [tier, setTier] = useState<number>(topUnlocked);

  async function runJob(job: string) {
    setBusy(true);
    const response = await fetch("/api/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ job }),
    });
    const result = await response.json();
    const extras = [
      result.partsReward && "Cleaning parts acquired.",
      result.event === "bonus" && `Bonus find +$${result.bonusCash}.`,
      result.event === "tipoff" && `Tip-off: ${result.energyRefund} Energy back.`,
      result.event === "heat" && "Heat spike +3.",
      result.riskPreview && `Risk: ${result.riskPreview.heatBand}, ${result.riskPreview.streetArrestChance}% arrest chance.`,
    ].filter(Boolean).join(" ");
    onMessage(
      result.ok
        ? result.arrested
          ? `ARRESTED · -$${result.arrestLoss}. You are in Jail for 10 minutes.`
          : result.succeeded
            ? `Success. +$${result.payout}, +${result.xpGain} XP. ${extras}`.trim()
            : result.payout > 0
              ? `Partial result. +$${result.payout}, +${result.heatGain} Heat.`
              : `The score went bad. No pay, +${result.heatGain} Heat.`
        : result.reason,
    );
    setBusy(false);
    if (result.ok) router.refresh();
  }

  return (
    <>
      <div className="tier-row" role="tablist" aria-label="Job tiers">
        {TIERS.map((entry) => (
          <button
            key={entry.tier}
            type="button"
            role="tab"
            aria-selected={tier === entry.tier}
            className={level < entry.minLevel ? "tier dim" : "tier"}
            onClick={() => setTier(entry.tier)}
          >
            <strong>{entry.label}</strong>
            <small>{level < entry.minLevel ? `Lv ${entry.minLevel}` : "Open"}</small>
          </button>
        ))}
      </div>
      {STREET_JOBS.filter((job) => job.tier === tier).map((job) => {
        const rules = findTier(job.tier);
        const locked = level < rules.minLevel;
        return (
          <article className={locked ? "row-card dim" : "row-card"} key={job.key}>
            <div>
              <h3>{job.name}</h3>
              <div className="chips">
                <span><b>{odds[job.key]}%</b> win</span>
                <span><b>{job.energyCost}</b> Energy</span>
                <span><b>${job.basePayout}</b></span>
                <span className="heat"><b>+{job.heatGain}</b> Heat</span>
              </div>
            </div>
            <button className="primary-button compact" type="button" disabled={busy || locked} onClick={() => runJob(job.key)}>
              {locked ? `Lv ${rules.minLevel}` : "Do it"}
            </button>
          </article>
        );
      })}
    </>
  );
}
