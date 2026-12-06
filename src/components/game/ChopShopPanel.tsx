"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CHOP_VEHICLES } from "@/server/catalog/chop-shop";
import {
  BAY_UPGRADE_COST,
  ECONOMIC_LADDER,
  RECOVERY_PASS_COST,
  SECURITY_UPGRADE_COST,
  TOOLS_UPGRADE_COST,
} from "@/server/catalog/economy";

interface ChopJob {
  id: string;
  vehicle_key: string;
  status: string;
  started_at: number;
  completes_at: number;
  estimated_payout: number;
  risk_snapshot: number;
}

export function ChopShopPanel() {
  const router = useRouter();
  const [jobs, setJobs] = useState<ChopJob[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [facility, setFacility] = useState<Record<string, unknown> | null>(null);

  async function refresh() {
    const response = await fetch("/api/chop-shop/status");
    const result = await response.json();
    setJobs(result.jobs ?? []);
    setFacility(result.facility ?? null);
  }

  useEffect(() => {
    refresh();
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  async function boost(vehicle: string) {
    setBusy(true);
    setMessage("");
    const response = await fetch("/api/chop-shop/boost", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ vehicle }),
    });
    const result = await response.json();
    setMessage(result.ok ? `${result.vehicle.name} is on a teardown bay.` : result.reason);
    setBusy(false);
    await refresh();
    if (result.ok) router.refresh();
  }

  async function claim(jobId: string) {
    setBusy(true);
    setMessage("");
    const response = await fetch("/api/chop-shop/claim", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobId }),
    });
    const result = await response.json();
    setMessage(result.ok ? `${result.outcome.toUpperCase()} · +$${result.payout} · +${result.xpGain} XP` : result.reason);
    setBusy(false);
    await refresh();
    if (result.ok) router.refresh();
  }

  async function upgradeSecurity() {
    setBusy(true);
    setMessage("");
    const response = await fetch("/api/chop-shop/upgrade", { method: "POST" });
    const result = await response.json();
    setMessage(result.ok ? `Security upgraded to Level 2 for $${result.cost}.` : result.reason);
    setBusy(false);
    await refresh();
    if (result.ok) router.refresh();
  }

  async function buyUpgrade(upgrade: "tools" | "bay") {
    setBusy(true);
    setMessage("");
    const response = await fetch("/api/chop-shop/upgrade", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ upgrade }),
    });
    const result = await response.json();
    setMessage(result.ok ? `${result.upgrade} upgraded to Level 2 for $${result.cost}.` : result.reason);
    setBusy(false);
    await refresh();
    if (result.ok) router.refresh();
  }

  function countdown(completesAt: number) {
    const seconds = Math.max(0, Math.ceil((completesAt - now) / 1000));
    const minutes = Math.floor(seconds / 60);
    return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
  }

  return (
    <div className="detail-page">
      <header className="detail-header">
        <div>
          <p className="eyebrow">South Cannon · Back bay</p>
          <h1>Chop Shop</h1>
        </div>
      </header>

      <section className="active-operation-panel" aria-labelledby="chop-operation-heading">
        <div>
          <p className="eyebrow">Active operation</p>
          <h2 id="chop-operation-heading">
            {jobs.some((job) => job.status === "in_progress")
              ? `${CHOP_VEHICLES.find((vehicle) => vehicle.key === jobs.find((job) => job.status === "in_progress")?.vehicle_key)?.name ?? "Vehicle"} in the bay`
              : "The bay is open"}
          </h2>
          {jobs.some((job) => job.status === "in_progress") ? (
            <p>When the teardown finishes, return here to resolve the result.</p>
          ) : (
            <p>Choose a vehicle below to turn a short downtime window into a high-potential Chop.</p>
          )}
        </div>
        {jobs.filter((job) => job.status === "in_progress").map((job) => (
          <div className="operation-timer" key={job.id}>
            <span>{countdown(job.completes_at)}</span>
            <small>{job.risk_snapshot}% risk · Est. ${job.estimated_payout}</small>
          </div>
        ))}
      </section>

      <section className="vehicle-selection" aria-label="Vehicle choices">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Available vehicles</p>
            <h2>Choose what enters the bay</h2>
          </div>
        </div>
        <div className="vehicle-grid">
        {CHOP_VEHICLES.map((vehicle) => (
          <article className="vehicle-card" key={vehicle.key}>
            <div className="vehicle-silhouette" aria-hidden="true">
              <span />
            </div>
            <div className="vehicle-details">
              <p className="eyebrow">{vehicle.teardownMinutes} minute teardown</p>
              <h3>{vehicle.name}</h3>
              <dl>
                <div><dt>Energy</dt><dd>12</dd></div>
                <div><dt>Payout</dt><dd>${vehicle.basePayout}</dd></div>
                <div><dt>Base risk</dt><dd>{vehicle.riskPercent}%</dd></div>
              </dl>
              <button className="primary-button" type="button" disabled={busy} onClick={() => boost(vehicle.key)}>
                Start teardown
              </button>
            </div>
          </article>
        ))}
        </div>
      </section>

      <section className="profile-card upgrade-card" aria-labelledby="upgrade-heading">
        <p className="eyebrow">Economic Ladder · Next Target</p>
        <h2 id="upgrade-heading">{ECONOMIC_LADDER[0].name}</h2>
        {Number(facility?.security_level ?? 1) < 2 ? (
          <>
            <p>Reduce the risk snapshot by 5 and bust Heat by 3.</p>
            <button className="primary-button" type="button" disabled={busy} onClick={upgradeSecurity}>
              Upgrade · ${SECURITY_UPGRADE_COST}
            </button>
          </>
        ) : (
          <p>Security Level 2 is active. Next goal: {ECONOMIC_LADDER[1].name} · ${ECONOMIC_LADDER[1].cost}</p>
        )}
      </section>
      {Number(facility?.security_level ?? 1) >= 2 && (
        <section className="upgrade-grid">
          <article className="profile-card">
            <p className="eyebrow">Economic Ladder · Yield</p>
            <h2>Tools Level 2</h2>
            <p>+10% clean Chop payout and rare-part chance.</p>
            <button
              className="secondary-button"
              type="button"
              disabled={busy || Number(facility?.tools_level ?? 1) >= 2}
              onClick={() => buyUpgrade("tools")}
            >
              {Number(facility?.tools_level ?? 1) >= 2 ? "Tools Level 2 Active" : `Upgrade · $${TOOLS_UPGRADE_COST}`}
            </button>
          </article>
          <article className="profile-card">
            <p className="eyebrow">Economic Ladder · Capacity</p>
            <h2>Bay Level 2</h2>
            <p>Run two timed teardowns at the same time.</p>
            <button
              className="secondary-button"
              type="button"
              disabled={busy || Number(facility?.bay_level ?? 1) >= 2}
              onClick={() => buyUpgrade("bay")}
            >
              {Number(facility?.bay_level ?? 1) >= 2 ? "Bay Level 2 Active" : `Upgrade · $${BAY_UPGRADE_COST}`}
            </button>
          </article>
        </section>
      )}

      <section className="detail-section" aria-labelledby="active-bay-heading">
        <div className="section-heading">
          <h2 id="active-bay-heading">Bay Status</h2>
        </div>
        {jobs.filter((job) => job.status === "in_progress").map((job) => (
          <article className="profile-card" key={job.id}>
            <p className="eyebrow">{job.risk_snapshot}% risk</p>
            <h3>{CHOP_VEHICLES.find((vehicle) => vehicle.key === job.vehicle_key)?.name ?? job.vehicle_key}</h3>
            <p>{countdown(job.completes_at)}</p>
            <button
              className="primary-button"
              type="button"
              disabled={busy || now < job.completes_at}
              onClick={() => claim(job.id)}
            >
              {now < job.completes_at ? "Teardown running" : "Claim chop"}
            </button>
          </article>
        ))}
        {!jobs.some((job) => job.status === "in_progress") && (
          <p className="last-rest">The bay is open.</p>
        )}
      </section>
      {message && <p className="form-error" role="status">{message}</p>}
    </div>
  );
}
