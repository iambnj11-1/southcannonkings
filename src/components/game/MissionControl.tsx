"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import hubPlate from "@/assets/hub/hub-plate.webp";
import { GRID_THUMBS } from "@/components/game/placeArt";
import { GRID, GRID_PLACES, GRID_ROW_LABELS, HUB_LINKS, HUB_TABS, digCells, gridRect, type HubRect } from "@/server/catalog/hub";
import {
  chopBay,
  formatCountdown,
  placeLines,
  withBayDone,
  type Objective,
  type RaidClock,
  type RoomStatus,
} from "@/server/engine/hub-math";

export interface MissionControlProps {
  day: number;
  perHour: number;
  heat: number;
  skillPoints: number;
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

const place = (rect: HubRect): CSSProperties => ({ left: `${rect.x}%`, top: `${rect.y}%`, width: `${rect.w}%`, height: `${rect.h}%` });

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
 * Home as a grid of places: the surface on top, the base below. Every picture is a link to its page.
 * The pictures carry no text; the labels, status lines, tabs, income and timers are drawn here from live data.
 */
export function MissionControl({ day, perHour, heat, skillPoints, status, raid, reports, chop, lastRestedAt, objective }: MissionControlProps) {
  const now = useNow();
  const lines = placeLines({ crib: status.crib, garage: status.garage, chop, lastRestedAt, perHour, skillPoints, heat, now });
  const hint = withBayDone(objective, chopBay(chop, now ?? 0));
  const cellH = (GRID.h - GRID.gap * (GRID.rows - 1)) / GRID.rows;

  return (
    <section className="hub" aria-label="Headquarters">
      <div className="hub-stage" style={{ "--ratio": GRID.canvasW / GRID.canvasH } as CSSProperties}>
        {/* A dark, blurred copy of the rock fills whatever the grid leaves empty, so there are no black bars. */}
        <div className="hub-ambient" aria-hidden="true" style={{ backgroundImage: `url(${hubPlate.src})` }} />
        <div className="hub-scene">
          {GRID_ROW_LABELS.map((label, row) => (
            <span
              key={label}
              className={row === 0 ? "hub-row-label surface" : "hub-row-label"}
              style={{ left: `${(34 / GRID.canvasW) * 100}%`, top: `${((GRID.y + row * (cellH + GRID.gap) + cellH / 2) / GRID.canvasH) * 100}%` }}
              aria-hidden="true"
            >
              {label}
            </span>
          ))}

          {GRID_PLACES.map((spot) => (
            <Link
              key={spot.key}
              className="hub-cell"
              href={spot.href}
              style={place(gridRect(spot.row, spot.col, spot.span))}
              aria-label={`${spot.label}. ${lines[spot.key]}.`}
            >
              <img src={GRID_THUMBS[spot.key].src} alt="" />
              <span className="hub-pin">{spot.label}</span>
              <span className="hub-cell-line">{lines[spot.key]}</span>
            </Link>
          ))}

          {digCells().map((cell) => (
            <div key={`${cell.row}:${cell.col}`} className="hub-dig" style={place(gridRect(cell.row, cell.col))} aria-hidden="true">
              <i>+</i>
              <span>Dig site</span>
            </div>
          ))}

          <div className="hub-strip">
            <nav className="hub-tabs" aria-label="Headquarters rooms">
              {HUB_TABS.map((tab) => (
                <Link key={tab.key} href={tab.href}>
                  {tab.label}
                  {tab.key === "squad" && <small>{status.squad.line.split(" ")[0]}</small>}
                </Link>
              ))}
            </nav>
            <div className="hub-strip-right">
              <Link className="hub-next" href={hint.href}>
                <b>Next up</b>
                <span>{hint.title}</span>
                <em>{hint.action} ›</em>
              </Link>
              <RaidNote raid={raid} reports={reports} now={now} />
              <div className="hub-stats">
                <span><b>${perHour.toLocaleString()}</b> / hr</span>
                <span>Day <b>{day}</b></span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
