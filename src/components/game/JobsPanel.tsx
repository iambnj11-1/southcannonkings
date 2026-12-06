"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { STREET_JOBS } from "@/server/catalog/jobs";

export function JobsPanel() {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function runJob(job: string) {
    setBusy(true);
    setMessage("");
    const response = await fetch("/api/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ job }),
    });
    const result = await response.json();
    setMessage(
      result.ok
        ? result.arrested
          ? `ARRESTED · -$${result.arrestLoss}. You are in Jail for 10 minutes.`
          : result.succeeded
            ? `Success. +$${result.payout}, +${result.xpGain} XP.${result.partsReward ? " Cleaning parts acquired." : ""}${result.riskPreview ? ` Risk preview: ${result.riskPreview.heatBand}, ${result.riskPreview.streetArrestChance}% arrest risk.` : ""}`
            : `Partial result. +$${result.payout}, +${result.heatGain} Heat.`
        : result.reason,
    );
    setBusy(false);
    if (result.ok) router.refresh();
  }

  return (
    <div className="detail-page">
      <header className="detail-header">
        <div>
          <p className="eyebrow">South Cannon · Quick work</p>
          <h1>Street Jobs</h1>
        </div>
      </header>
      <div className="action-grid">
        {STREET_JOBS.map((job) => (
          <article className="location-card" key={job.key}>
            <div>
              <p className="eyebrow">
                {job.energyCost} Energy · ${job.basePayout} payout · {job.heatGain} Heat
              </p>
              <h3>{job.name}</h3>
              <p>{job.description}</p>
              {job.key === "lookout" && <p>Success reveals current risk and Heat information.</p>}
              {job.key === "swap" && <p>Success can grant a cleaning-parts inventory item.</p>}
            </div>
            <button className="secondary-button" type="button" disabled={busy} onClick={() => runJob(job.key)}>
              Take job
            </button>
          </article>
        ))}
      </div>
      {message && <p className="form-error" role="status">{message}</p>}
    </div>
  );
}
