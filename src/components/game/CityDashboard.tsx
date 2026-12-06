"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PlayerHero } from "@/components/game/PlayerHero";
import { LocationCard } from "@/components/shared/LocationCard";
import southCannonHq from "@/assets/locations/south-cannon-hq.webp";
import theChop from "@/assets/locations/the-chop.webp";
import privateAirfield from "@/assets/locations/private-airfield.webp";
import ravenSkyLounge from "@/assets/locations/raven-sky-lounge.webp";
import kingpinEstate from "@/assets/locations/kingpin-estate.webp";
import gym from "@/assets/locations/gym.webp";
import armory from "@/assets/locations/armory.webp";
import armoryUpgrade from "@/assets/locations/armory-upgrade.webp";
import eastsideLocosTurf from "@/assets/locations/eastside-locos-turf.webp";
import fenceCompound from "@/assets/locations/fence-compound.webp";
import racingHub from "@/assets/locations/racing-hub.webp";

interface ChopJob {
  id: string;
  vehicle_key: string;
  status: string;
  completes_at: number;
  estimated_payout: number;
  risk_snapshot: number;
}

export function CityDashboard({ character }: { character: Record<string, unknown> }) {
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

  const activeJobs = jobs.filter((job) => job.status === "in_progress");
  const cash = Number(character.cash ?? 0);
  const securityLevel = Number(facility?.security_level ?? 1);
  const objective = activeJobs.length > 0
    ? {
        title: "Wait for the teardown",
        detail: "The vehicle is working. Return when the bay timer reaches zero.",
        action: "View Chop Shop",
        href: "/chop-shop",
        step: "02",
      }
    : securityLevel < 2 && cash < 650
      ? {
          title: "Earn toward Security Level 2",
          detail: `$${650 - cash} more cash unlocks lower Chop Shop risk.`,
          action: "Choose an activity",
          href: "/jobs",
          step: "01",
        }
      : securityLevel < 2
      ? {
          title: "Upgrade your Chop Shop",
          detail: "Security Level 2 reduces risk and bust Heat.",
          action: "Open Chop Shop",
          href: "/chop-shop",
          step: "03",
        }
      : cash < 900
        ? {
            title: "Earn toward Tools Level 2",
            detail: `$${900 - cash} more cash unlocks better clean-Chop payouts.`,
            action: "Choose a higher payout",
            href: "/jobs",
            step: "04",
          }
        : {
            title: "Improve Chop Shop Tools",
            detail: "Tools Level 2 adds payout and rare-part chances.",
            action: "Open Chop Shop",
            href: "/chop-shop",
            step: "05",
          };

  function vehicleName(key: string) {
    return key === "south_cannon_coupe" ? "South Cannon Coupe" : "Old-School Sedan";
  }

  function countdown(completesAt: number) {
    const seconds = Math.max(0, Math.ceil((completesAt - now) / 1000));
    const minutes = Math.floor(seconds / 60);
    return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
  }

  return (
    <div className="city-dashboard">
      <section className="district-hero">
        <div className="hero-skyline" aria-hidden="true" />
        <div className="district-identity">
          <PlayerHero
            variant="city"
            level={Number(character.level ?? 1)}
            cash={cash}
            heat={Number(character.heat ?? 0)}
            reputation={Number(character.reputation ?? 0)}
          />
          <div className="district-copy">
            <p className="eyebrow">South Austin · Unlocked District</p>
            <h1>South Cannon</h1>
            <p>Build your name in the back bays, corners, and night streets.</p>
          </div>
        </div>
      </section>

      <section className="city-command-grid" aria-label="Current play direction">
        <article className="objective-panel">
          <div>
            <p className="eyebrow">Current Objective · {objective.step}</p>
            <h2>{objective.title}</h2>
            <p>{objective.detail}</p>
          </div>
          <Link className="primary-button objective-action" href={objective.href}>
            {objective.action}
          </Link>
        </article>

        <article className="active-operation">
          <div className="operation-heading">
            <div>
              <p className="eyebrow">Active Operation</p>
              <h2>{activeJobs[0] ? vehicleName(activeJobs[0].vehicle_key) : "No vehicle active"}</h2>
            </div>
            {activeJobs[0] && <strong>{countdown(activeJobs[0].completes_at)}</strong>}
          </div>
          {activeJobs[0] ? (
            <>
              <p>Teardown bay · {activeJobs[0].risk_snapshot}% current risk</p>
              <Link className="secondary-button" href="/chop-shop">Open operation</Link>
            </>
          ) : (
            <>
              <p>The back bay is open. Choose a vehicle to begin a timed teardown.</p>
              {objective.href !== "/chop-shop" && (
                <Link className="secondary-button" href="/chop-shop">Visit Chop Shop</Link>
              )}
            </>
          )}
        </article>
      </section>

      <section className="district-actions" aria-labelledby="district-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">South Cannon</p>
            <h2 id="district-heading">Where will you make your move?</h2>
          </div>
        </div>
        <div className="location-grid visual-location-grid">
          <LocationCard
            image={southCannonHq}
            eyebrow="Headquarters"
            title="South Cannon HQ"
            description="Your home base for recovery, standing, and the next move."
            status="available"
            actionLabel="Enter HQ"
            href="/safe-house"
          />
          <LocationCard
            image={theChop}
            eyebrow="Timed work"
            title="The Chop"
            description="Start a vehicle teardown and claim a clean, hot, or busted result."
            status="available"
            actionLabel="Enter the Chop"
            href="/chop-shop"
          />
          <LocationCard
            image={gym}
            eyebrow="South Cannon"
            title="The Gym"
            description="Build strength and endurance through physical training."
            status="available"
            actionLabel="View Gym"
          />
          <LocationCard
            image={armory}
            eyebrow="South Cannon"
            title="The Armory"
            description="Review future equipment and upgrade opportunities."
            status="available"
            actionLabel="View Armory"
          />
        </div>

        <details className="locked-locations">
          <summary>
            <span>Coming later</span>
            <small>7 locations · unlock as you grow</small>
          </summary>
          <div className="location-grid visual-location-grid">
          <LocationCard
            image={privateAirfield}
            eyebrow="District 02"
            title="Private Airfield"
            description="A future high-value operation destination."
            status="future"
            actionLabel="Locked"
          />
          <LocationCard
            image={ravenSkyLounge}
            eyebrow="Downtown"
            title="Raven Sky Lounge"
            description="A future Downtown reputation and story destination."
            status="future"
            actionLabel="Locked"
          />
          <LocationCard
            image={kingpinEstate}
            eyebrow="Downtown"
            title="Kingpin Estate"
            description="A future late-game empire and influence destination."
            status="future"
            actionLabel="Locked"
          />
          <LocationCard
            image={eastsideLocosTurf}
            eyebrow="East Austin"
            title="Eastside Locos Turf"
            description="A future district operation and territory destination."
            status="future"
            actionLabel="Locked"
          />
          <LocationCard
            image={armoryUpgrade}
            eyebrow="Future upgrade"
            title="Armory Upgrade"
            description="A future destination for enhanced equipment."
            status="future"
            actionLabel="Locked"
          />
          <LocationCard
            image={fenceCompound}
            eyebrow="Future operation"
            title="Fence Compound"
            description="A future high-risk resale and parts destination."
            status="future"
            actionLabel="Locked"
          />
          <LocationCard
            image={racingHub}
            eyebrow="Future operation"
            title="Racing Hub"
            description="A future vehicle, timing, and street-performance destination."
            status="future"
            actionLabel="Locked"
          />
          </div>
        </details>
      </section>

      <section className="district-map-section" aria-labelledby="district-map-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Austin District Map</p>
            <h2 id="district-map-heading">The next block is not the only block.</h2>
          </div>
        </div>
        <div className="district-map">
          <div className="map-river" aria-hidden="true">Lady Bird Lake</div>
          <div className="map-node south-cannon">
            <span />
            <strong>South Cannon</strong>
            <small>Unlocked</small>
          </div>
          <div className="map-node downtown">
            <span />
            <strong>Downtown Austin</strong>
            <small>Locked</small>
          </div>
        </div>
      </section>

      <section className="progression-strip" aria-label="Progression destinations">
        <div>
          <p className="eyebrow">Reputation</p>
          <strong>{Number(character.reputation ?? 0)}</strong>
          <span>South Cannon standing</span>
        </div>
        <div>
          <p className="eyebrow">Current destination</p>
          <strong>
            {securityLevel >= 2
              ? cash >= 900 ? "Tools Level 2" : `$${900 - cash} to Tools 2`
              : cash >= 650 ? "Security Level 2" : `$${650 - cash} to Security 2`}
          </strong>
          <span>{securityLevel >= 2 ? "$900 upgrade" : "$650 upgrade"}</span>
        </div>
        <div>
          <p className="eyebrow">Next destination</p>
          <strong>{securityLevel >= 2 ? "Downtown access" : "Tools Level 2"}</strong>
          <span>{securityLevel >= 2 ? "Future unlock" : "$900 · after Security 2"}</span>
        </div>
      </section>
    </div>
  );
}
