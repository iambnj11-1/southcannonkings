"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { RecoveryTimer } from "@/components/game/RecoveryTimer";
import { CHOP_VEHICLES } from "@/server/catalog/chop-shop";
import { xpNeededForLevel } from "@/server/catalog/progression";
import marcusKing from "@/assets/characters/marcus-king.webp";
import southCannonHq from "@/assets/locations/south-cannon-hq.webp";
import theChop from "@/assets/locations/the-chop.webp";

interface ChopJob {
  id: string;
  vehicle_key: string;
  status: string;
  completes_at: number;
}

function getObjective(cash: number, securityLevel: number, busy: boolean) {
  if (busy) {
    return { title: "Wait for the teardown", detail: "Return when the bay timer hits zero.", action: "Chop Shop", href: "/chop-shop" };
  }
  if (securityLevel < 2 && cash < 650) {
    return { title: "Earn toward Security 2", detail: `$${650 - cash} more unlocks lower Chop Shop risk.`, action: "Take a job", href: "/jobs" };
  }
  if (securityLevel < 2) {
    return { title: "Upgrade your Chop Shop", detail: "Security 2 cuts risk and bust Heat.", action: "Upgrade", href: "/chop-shop" };
  }
  if (cash < 900) {
    return { title: "Earn toward Tools 2", detail: `$${900 - cash} more unlocks better Chop payouts.`, action: "Take a job", href: "/jobs" };
  }
  return { title: "Improve Chop Shop Tools", detail: "Tools 2 adds payout and rare-part chances.", action: "Upgrade", href: "/chop-shop" };
}

export function HomeScreen({
  character,
  raidAlert = null,
}: {
  character: Record<string, unknown>;
  /** Raids you haven't looked at yet. */
  raidAlert?: { count: number; lost: number } | null;
}) {
  const [jobs, setJobs] = useState<ChopJob[]>([]);
  const [facility, setFacility] = useState<Record<string, unknown> | null>(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    fetch("/api/chop-shop/status")
      .then((response) => response.json())
      .then((result) => {
        setJobs(result.jobs ?? []);
        setFacility(result.facility ?? null);
      })
      .catch(() => {
        setJobs([]);
        setFacility(null);
      });
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const level = Number(character.level ?? 1);
  const xp = Number(character.xp ?? 0);
  const cash = Number(character.cash ?? 0);
  const xpNeeded = xpNeededForLevel(level);
  const active = jobs.find((job) => job.status === "in_progress");
  const objective = getObjective(cash, Number(facility?.security_level ?? 1), Boolean(active));

  const remaining = active ? Math.max(0, Math.ceil((active.completes_at - now) / 1000)) : 0;
  const countdown = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`;
  const vehicleName = CHOP_VEHICLES.find((vehicle) => vehicle.key === active?.vehicle_key)?.name ?? "Vehicle";

  return (
    <div className="screen">
      <Link className="home-id" href="/character" aria-label="View Marcus King's profile">
        <img src={marcusKing.src} alt="" />
        <div>
          <h1>Marcus King</h1>
          <small>Founder · Level {level} · {xp} / {xpNeeded} XP</small>
          <div className="xp-bar" aria-hidden="true"><span style={{ width: `${Math.min(100, (xp / xpNeeded) * 100)}%` }} /></div>
        </div>
      </Link>

      {raidAlert && (
        <Link className="raid-alert" href="/turf">
          <span>Raid at the crib{raidAlert.count > 1 ? `s (${raidAlert.count})` : ""}{raidAlert.lost > 0 ? ` · -$${raidAlert.lost.toLocaleString()}` : " · held"}</span>
          <b>See</b>
        </Link>
      )}

      <section className="card accent" aria-label="Next objective">
        <p className="eyebrow">Next up</p>
        <div className="card-row">
          <div>
            <h2>{objective.title}</h2>
            <p>{objective.detail}</p>
          </div>
          <Link className="btn-link solid" href={objective.href}>{objective.action}</Link>
        </div>
      </section>

      <section className="card" aria-label="Chop Shop status">
        <p className="eyebrow">Chop Shop</p>
        <div className="card-row">
          {active ? (
            <>
              <div>
                <h3>{vehicleName}</h3>
                <p>{remaining > 0 ? `Teardown running · ${countdown}` : "Teardown done"}</p>
              </div>
              <Link className="btn-link" href="/chop-shop">{remaining > 0 ? "View" : "Claim"}</Link>
            </>
          ) : (
            <>
              <div>
                <h3>Bay open</h3>
                <p>Pick a vehicle to start a timed teardown.</p>
              </div>
              <Link className="btn-link" href="/chop-shop">Start</Link>
            </>
          )}
        </div>
      </section>

      <div className="tile-row">
        <Link className="tile" href="/safe-house">
          <img src={southCannonHq.src} alt="" />
          <strong>Safe House</strong>
          <RecoveryTimer lastRestedAt={character.last_rested_at ? Number(character.last_rested_at) : null} />
        </Link>
        <Link className="tile" href="/jobs">
          <img src={theChop.src} alt="" />
          <strong>Street Jobs</strong>
          <small>Spend Energy, earn cash</small>
        </Link>
      </div>

      <div className="link-row">
        <Link href="/cannon-corner">Cannon Corner <span aria-hidden="true">›</span></Link>
        <Link href="/character">Skills &amp; profile <span aria-hidden="true">›</span></Link>
      </div>
    </div>
  );
}
