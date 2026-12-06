"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { STREET_JOBS } from "@/server/catalog/jobs";

export function StreetJobsList({
  onMessage,
  odds,
}: {
  onMessage: (text: string) => void;
  odds: Record<string, number>;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function runJob(job: string) {
    setBusy(true);
    const response = await fetch("/api/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ job }),
    });
    const result = await response.json();
    onMessage(
      result.ok
        ? result.arrested
          ? `ARRESTED · -$${result.arrestLoss}. You are in Jail for 10 minutes.`
          : result.succeeded
            ? `Success. +$${result.payout}, +${result.xpGain} XP.${result.partsReward ? " Cleaning parts acquired." : ""}${result.riskPreview ? ` Risk: ${result.riskPreview.heatBand}, ${result.riskPreview.streetArrestChance}% arrest chance.` : ""}`
            : `Partial result. +$${result.payout}, +${result.heatGain} Heat.`
        : result.reason,
    );
    setBusy(false);
    if (result.ok) router.refresh();
  }

  return (
    <>
      {STREET_JOBS.map((job) => (
        <article className="row-card" key={job.key}>
          <div>
            <h3>{job.name}</h3>
            <div className="chips">
              <span><b>{odds[job.key]}%</b> win</span>
              <span><b>{job.energyCost}</b> Energy</span>
              <span><b>${job.basePayout}</b></span>
              <span className="heat"><b>+{job.heatGain}</b> Heat</span>
            </div>
          </div>
          <button className="primary-button compact" type="button" disabled={busy} onClick={() => runJob(job.key)}>
            Do it
          </button>
        </article>
      ))}
    </>
  );
}
