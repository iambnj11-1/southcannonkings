"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CHOP_ENERGY_COST, CHOP_VEHICLES } from "@/server/catalog/chop-shop";
import { BAY_UPGRADE_COST, SECURITY_UPGRADE_COST, TOOLS_UPGRADE_COST } from "@/server/catalog/economy";

interface ChopJob {
  id: string;
  vehicle_key: string;
  status: string;
  completes_at: number;
  estimated_payout: number;
  risk_snapshot: number;
}

type Upgrade = "security" | "tools" | "bay";

export function ChopShopView({ onMessage }: { onMessage: (text: string) => void }) {
  const router = useRouter();
  const [jobs, setJobs] = useState<ChopJob[]>([]);
  const [facility, setFacility] = useState<Record<string, unknown> | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());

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

  async function post(url: string, body: unknown, success: (result: Record<string, any>) => string) {
    setBusy(true);
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const result = await response.json();
    onMessage(result.ok ? success(result) : result.reason);
    setBusy(false);
    await refresh();
    if (result.ok) router.refresh();
  }

  const start = (vehicle: string) =>
    post("/api/chop-shop/boost", { vehicle }, (result) => `${result.vehicle.name} is on a teardown bay.`);
  const claim = (jobId: string) =>
    post("/api/chop-shop/claim", { jobId }, (result) => `${String(result.outcome).toUpperCase()} · +$${result.payout} · +${result.xpGain} XP`);
  const upgrade = (kind: Upgrade) =>
    post(
      "/api/chop-shop/upgrade",
      kind === "security" ? {} : { upgrade: kind },
      (result) => `${kind === "security" ? "Security" : result.upgrade} upgraded to Level 2 for $${result.cost}.`,
    );

  function countdown(completesAt: number) {
    const seconds = Math.max(0, Math.ceil((completesAt - now) / 1000));
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  }

  const running = jobs.filter((job) => job.status === "in_progress");
  const securityOwned = Number(facility?.security_level ?? 1) >= 2;
  const upgrades: { kind: Upgrade; name: string; effect: string; cost: number; owned: boolean; locked: boolean }[] = [
    { kind: "security", name: "Security 2", effect: "−5 risk, −3 bust Heat", cost: SECURITY_UPGRADE_COST, owned: securityOwned, locked: false },
    { kind: "tools", name: "Tools 2", effect: "+10% clean payout", cost: TOOLS_UPGRADE_COST, owned: Number(facility?.tools_level ?? 1) >= 2, locked: !securityOwned },
    { kind: "bay", name: "Bay 2", effect: "Two teardowns at once", cost: BAY_UPGRADE_COST, owned: Number(facility?.bay_level ?? 1) >= 2, locked: !securityOwned },
  ];

  return (
    <>
      {running.length > 0 ? (
        running.map((job) => {
          const done = now >= job.completes_at;
          return (
            <article className="card accent" key={job.id}>
              <p className="eyebrow">In the bay · {job.risk_snapshot}% risk · est. ${job.estimated_payout}</p>
              <div className="card-row">
                <div>
                  <h3>{CHOP_VEHICLES.find((vehicle) => vehicle.key === job.vehicle_key)?.name ?? "Vehicle"}</h3>
                  <p>{done ? "Teardown done" : `Running · ${countdown(job.completes_at)}`}</p>
                </div>
                <button className="primary-button compact" type="button" disabled={busy || !done} onClick={() => claim(job.id)}>
                  {done ? "Claim" : "Wait"}
                </button>
              </div>
            </article>
          );
        })
      ) : (
        <article className="card">
          <p className="eyebrow">Bay</p>
          <h3>The bay is open</h3>
        </article>
      )}

      {CHOP_VEHICLES.map((vehicle) => (
        <article className="row-card" key={vehicle.key}>
          <div>
            <h3>{vehicle.name}</h3>
            <div className="chips">
              <span><b>{CHOP_ENERGY_COST}</b> Energy</span>
              <span><b>${vehicle.basePayout}</b></span>
              <span><b>{vehicle.teardownMinutes}</b> min</span>
              <span className="heat"><b>{vehicle.riskPercent}%</b> risk</span>
            </div>
          </div>
          <button className="primary-button compact" type="button" disabled={busy} onClick={() => start(vehicle.key)}>
            Start
          </button>
        </article>
      ))}

      {upgrades.map((entry) => (
        <article className={entry.locked ? "row-card dim" : "row-card"} key={entry.kind}>
          <div>
            <h3>{entry.name}</h3>
            <div className="chips"><span>{entry.effect}</span></div>
          </div>
          <button
            className="secondary-button compact"
            type="button"
            disabled={busy || entry.owned || entry.locked}
            onClick={() => upgrade(entry.kind)}
          >
            {entry.owned ? "Owned" : entry.locked ? "Locked" : `$${entry.cost}`}
          </button>
        </article>
      ))}
    </>
  );
}
