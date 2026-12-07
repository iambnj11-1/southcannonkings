"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import hubPlate from "@/assets/hub/hub-plate.webp";
import { HQ_IMAGE, HQ_ROOMS, HUB_LINKS, type HubRect } from "@/server/catalog/hub";
import {
  chopBay,
  formatCountdown,
  restStatus,
  withBayDone,
  type Objective,
  type RaidClock,
  type RoomStatus,
} from "@/server/engine/hub-math";

export interface HqScreenProps {
  day: number;
  perHour: number;
  status: { crib: RoomStatus; garage: RoomStatus };
  raid: RaidClock;
  /** Raids you have not looked at yet, or null when there are none. */
  reports: { count: number; lost: number } | null;
  /** The teardown in progress, or null when the chop bay is open. */
  chop: { vehicle: string; completesAt: number } | null;
  lastRestedAt: number | null;
  objective: Objective;
}

const place = (rect: HubRect): CSSProperties => ({ left: `${rect.x}%`, top: `${rect.y}%`, width: `${rect.w}%`, height: `${rect.h}%` });

function useNow() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

function raidText(raid: RaidClock, reports: HqScreenProps["reports"], now: number | null) {
  if (reports) return `${reports.count > 1 ? `${reports.count} raid reports` : "Raid report"}${reports.lost > 0 ? ` · -$${reports.lost.toLocaleString()}` : " · held"}`;
  if (raid.kind === "grace") return `Raids begin at Level ${raid.level}`;
  if (raid.kind === "starting") return "Raid watch starting";
  return now === null ? "…" : `Next check ${formatCountdown(raid.at - now)}`;
}

/**
 * HQ: the base overview. This is a stand-in built on the painted cutaway until the new HQ art is ready.
 * The two lit rooms are links, and a small panel lists what needs your attention today.
 */
export function HqScreen({ day, perHour, status, raid, reports, chop, lastRestedAt, objective }: HqScreenProps) {
  const now = useNow();
  const bay = chopBay(chop, now ?? 0);
  const rest = restStatus(lastRestedAt, now ?? 0);
  const hint = withBayDone(objective, bay);
  const lines = { crib: status.crib.line, garage: status.garage.line };

  return (
    <div className="home-hub">
      <section className="hub" aria-label="Headquarters">
        <div className="hub-stage" style={{ "--ratio": HQ_IMAGE.width / HQ_IMAGE.height } as CSSProperties}>
          <div className="hub-ambient" aria-hidden="true" style={{ backgroundImage: `url(${hubPlate.src})` }} />
          <div className="hub-scene">
            <img className="hub-art" src={hubPlate.src} width={HQ_IMAGE.width} height={HQ_IMAGE.height} alt="Cutaway of your hideout: a boarded-up crib above a bare garage, with unbuilt rooms dug into the dark rock." />

            {HQ_ROOMS.map((room) => (
              <Link key={room.key} className="hub-room" href={room.href} style={place(room.rect)} aria-label={`${room.label}. ${lines[room.key]}.`}>
                <span className="hub-room-name">{room.label}</span>
                <span className="hub-room-line">{lines[room.key]}</span>
              </Link>
            ))}

            <aside className="hq-panel" aria-label="Today">
              <h1>HQ · Day {day}</h1>
              <ul>
                <li>
                  <Link href={hint.href}><b>Next up</b><span>{hint.title}</span><em>{hint.action} ›</em></Link>
                </li>
                <li>
                  <Link className={reports ? "hot" : undefined} href={HUB_LINKS.raids}><b>Raids</b><span>{raidText(raid, reports, now)}</span></Link>
                </li>
                <li>
                  <Link href={HUB_LINKS.chopShop}>
                    <b>Chop bay</b>
                    <span>
                      {now === null ? "…" : bay.kind === "open" ? "Open" : bay.kind === "running" ? `${bay.vehicle} · ${formatCountdown(bay.remaining)}` : `${bay.vehicle} · Claim`}
                    </span>
                  </Link>
                </li>
                <li>
                  <Link href={HUB_LINKS.crib}>
                    <b>Rest</b>
                    <span>{now === null ? "…" : rest.ready ? "Ready" : `In ${formatCountdown(rest.remaining)}`}</span>
                  </Link>
                </li>
                <li>
                  <Link href="/turf"><b>Income</b><span>${perHour.toLocaleString()} / hr</span></Link>
                </li>
              </ul>
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}
