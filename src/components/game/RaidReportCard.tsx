"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { describeReport, summarizeReports, type RaidReport } from "@/server/engine/raid-report";

/** What happened to the crib while you were away. Stays until you say you've seen it. */
export function RaidReportCard({ reports }: { reports: RaidReport[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  if (reports.length === 0) return null;

  const summary = summarizeReports(reports);
  const title =
    summary.worst === "held"
      ? summary.count > 1 ? `${summary.count} raids, all held` : "A raid, and the crib held"
      : summary.worst === "bad"
        ? "Rough night at the crib"
        : "Someone hit the crib";

  async function dismiss() {
    setBusy(true);
    await fetch("/api/crib", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "seen" }),
    });
    setBusy(false);
    router.refresh();
  }

  return (
    <article className={summary.worst === "held" ? "card accent" : "card raid"} role="status">
      <div className="card-row">
        <div>
          <p className="eyebrow">Raid report</p>
          <h3>{title}</h3>
          <div className="chips">
            {summary.lost > 0 && <span className="heat"><b>-${summary.lost.toLocaleString()}</b></span>}
            {summary.carDamage > 0 && <span>car -{summary.carDamage}%</span>}
            {summary.hurt.length > 0 && <span>{summary.hurt.join(", ")} hurt</span>}
            {summary.worst === "held" && <span>{describeReport(reports[0])}</span>}
          </div>
        </div>
        <button className="secondary-button compact" type="button" disabled={busy} onClick={dismiss}>
          Got it
        </button>
      </div>
    </article>
  );
}
