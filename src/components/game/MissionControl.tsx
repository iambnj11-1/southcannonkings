"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import hubPlate from "@/assets/hub/hub-plate.webp";
import { HUB_IMAGE, HUB_LINKS, HUB_LOCKED, HUB_ROOMS, type HubRect } from "@/server/catalog/hub";
import { formatCountdown, type RaidClock, type RoomStatus } from "@/server/engine/hub-math";

export interface MissionControlProps {
  day: number;
  perHour: number;
  heat: number;
  status: { crib: RoomStatus; garage: RoomStatus; squad: RoomStatus };
  raid: RaidClock;
  /** Raids you have not looked at yet, or null when there are none. */
  reports: { count: number; lost: number } | null;
}

const place = (rect: HubRect) => ({ left: `${rect.x}%`, top: `${rect.y}%`, width: `${rect.w}%`, height: `${rect.h}%` });

/** Next raid check, counting down live. Only the numbers tick; the server decides when a raid happens. */
function RaidNote({ raid, reports }: Pick<MissionControlProps, "raid" | "reports">) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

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
 * room labels, income, day, raid countdown) is drawn here on top, from live data.
 */
export function MissionControl({ day, perHour, heat, status, raid, reports }: MissionControlProps) {
  const rooms = { crib: status.crib, garage: status.garage } as const;

  return (
    <section className="hub" aria-label="Headquarters">
      <div className="hub-stage" style={{ aspectRatio: `${HUB_IMAGE.width} / ${HUB_IMAGE.height}` }}>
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

        <nav className="hub-tabs" aria-label="Headquarters rooms">
          <Link href={HUB_LINKS.crib}>Crib</Link>
          <Link href={HUB_LINKS.squad}>Squad <small>{status.squad.line.split(" ")[0]}</small></Link>
          <Link href={HUB_LINKS.garage}>Garage</Link>
          <span className="hub-heat" aria-label={`Heat ${heat} percent`}>Heat <b>{heat}%</b></span>
        </nav>

        <div className="hub-corner">
          <span><b>${perHour.toLocaleString()}</b> / hr</span>
          <span>Day <b>{day}</b></span>
        </div>

        <RaidNote raid={raid} reports={reports} />
      </div>
    </section>
  );
}
