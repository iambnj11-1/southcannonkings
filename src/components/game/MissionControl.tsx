"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import hubPlate from "@/assets/hub/hub-plate.webp";
import { HUB_IMAGE, HUB_LINKS, HUB_LOCKED, HUB_ROOMS, type HubRect, type HubRoomKey } from "@/server/catalog/hub";
import {
  chopBay,
  formatCountdown,
  restStatus,
  withBayDone,
  type Objective,
  type RaidClock,
  type RoomStatus,
} from "@/server/engine/hub-math";

export interface MissionControlProps {
  day: number;
  perHour: number;
  status: { crib: RoomStatus; garage: RoomStatus; squad: RoomStatus };
  raid: RaidClock;
  /** Raids you have not looked at yet, or null when there are none. */
  reports: { count: number; lost: number } | null;
  /** The teardown in progress, or null when the chop bay is open. */
  chop: { vehicle: string; completesAt: number } | null;
  /** When you last rested at the Safe House, or null if you never have. */
  lastRestedAt: number | null;
  objective: Objective;
}

const place = (rect: HubRect) => ({ left: `${rect.x}%`, top: `${rect.y}%`, width: `${rect.w}%`, height: `${rect.h}%` });

/** The top-right corner of a room, where its status chip sits. */
const cornerOf = (key: HubRoomKey) => {
  const rect = HUB_ROOMS.find((room) => room.key === key)!.rect;
  return { left: `${rect.x + rect.w}%`, top: `${rect.y}%` };
};

/** One shared clock for every countdown on the screen. Starts empty so the server and browser agree on first paint. */
function useNow() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

/** Next raid check. Only the numbers tick; the server decides when a raid happens. */
function RaidNote({ raid, reports, now }: Pick<MissionControlProps, "raid" | "reports"> & { now: number | null }) {
  if (reports) {
    return (
      <Link className="hub-alert hot" href={HUB_LINKS.raids}>
        <b>Incoming</b>
        <span>
          {reports.count > 1 ? `${reports.count} raid reports` : "Raid report"}
          {reports.lost > 0 ? ` · -$${reports.lost.toLocaleString()}` : " · held"}
        </span>
      </Link>
    );
  }
  if (raid.kind === "grace") {
    return (
      <div className="hub-alert">
        <b>Quiet</b>
        <span>Raids begin at Level {raid.level}</span>
      </div>
    );
  }
  if (raid.kind === "starting") {
    return (
      <div className="hub-alert">
        <b>Quiet</b>
        <span>Raid watch starting</span>
      </div>
    );
  }
  return (
    <div className="hub-alert">
      <b>Next raid check</b>
      <span>{now === null ? "…" : formatCountdown(raid.at - now)}</span>
    </div>
  );
}

/**
 * Home as a base cutaway. The picture carries no text or numbers: everything that changes (tabs,
 * room labels, chips, income, day, raid countdown) is drawn here on top, from live data.
 */
export function MissionControl({ day, perHour, status, raid, reports, chop, lastRestedAt, objective }: MissionControlProps) {
  const now = useNow();
  const rooms = { crib: status.crib, garage: status.garage } as const;
  const bay = chopBay(chop, now ?? 0);
  const rest = restStatus(lastRestedAt, now ?? 0);
  const hint = withBayDone(objective, bay);

  return (
    <section className="hub" aria-label="Headquarters">
      <div className="hub-stage" style={{ "--ratio": HUB_IMAGE.width / HUB_IMAGE.height } as CSSProperties}>
        {/* A dark, blurred copy of the picture fills whatever the real picture leaves empty, so there are no black bars. */}
        <div className="hub-ambient" aria-hidden="true" style={{ backgroundImage: `url(${hubPlate.src})` }} />
        <div className="hub-scene">
        <img className="hub-art" src={hubPlate.src} width={HUB_IMAGE.width} height={HUB_IMAGE.height} alt="Cutaway of your hideout: a boarded-up crib above a bare garage, with unbuilt rooms dug into the dark rock." />

        {HUB_LOCKED.map((rect, index) => (
          <div className="hub-locked" key={index} style={place(rect)} aria-hidden="true">
            <span>Locked</span>
          </div>
        ))}

        {HUB_ROOMS.map((room) => (
          <Link
            key={room.key}
            className="hub-room"
            href={HUB_LINKS[room.key]}
            style={place(room.rect)}
            aria-label={`${rooms[room.key].title}. ${rooms[room.key].line}.`}
          >
            <span className="hub-room-name">{rooms[room.key].title}</span>
            <span className="hub-room-line">{rooms[room.key].line}</span>
          </Link>
        ))}

        {/* Status chips sit in a room's top-right corner. They are siblings of the room link, never inside it. */}
        <Link
          className={now !== null && !rest.ready ? "hub-chip" : "hub-chip ready"}
          href={HUB_LINKS.safeHouse}
          style={cornerOf("crib")}
        >
          <b>Safe House</b>
          <span>{now === null ? "…" : rest.ready ? "Rest ready" : `Rest in ${formatCountdown(rest.remaining)}`}</span>
        </Link>
        <Link className={bay.kind === "done" ? "hub-chip ready" : "hub-chip"} href={HUB_LINKS.chopShop} style={cornerOf("garage")}>
          <b>Chop bay</b>
          <span>
            {now === null
              ? "…"
              : bay.kind === "open"
                ? "Open"
                : bay.kind === "running"
                  ? `${bay.vehicle} · ${formatCountdown(bay.remaining)}`
                  : `${bay.vehicle} · Claim`}
          </span>
        </Link>

        <nav className="hub-tabs" aria-label="Headquarters rooms">
          <Link href={HUB_LINKS.crib}>Crib</Link>
          <Link href={HUB_LINKS.squad}>Squad <small>{status.squad.line.split(" ")[0]}</small></Link>
          <Link href={HUB_LINKS.garage}>Garage</Link>
          <Link href={HUB_LINKS.corner}>Corner</Link>
        </nav>

        <div className="hub-corner">
          <span><b>${perHour.toLocaleString()}</b> / hr</span>
          <span>Day <b>{day}</b></span>
        </div>

        <div className="hub-bottom">
          <Link className="hub-next" href={hint.href}>
            <b>Next up</b>
            <span>{hint.title}</span>
            <em>{hint.action} ›</em>
          </Link>
          <RaidNote raid={raid} reports={reports} now={now} />
        </div>
        </div>
      </div>
    </section>
  );
}
