"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import hubPlate from "@/assets/hub/hub-plate.webp";
import { GRID_THUMBS } from "@/components/game/placeArt";
import { GRID, GRID_PLACES, GRID_ROW_LABELS, digCells, gridRect, type HubRect } from "@/server/catalog/hub";
import { placeLines, type RoomStatus } from "@/server/engine/hub-math";

export interface WorkshopGridProps {
  perHour: number;
  heat: number;
  skillPoints: number;
  status: { crib: RoomStatus; garage: RoomStatus };
  /** The teardown in progress, or null when the chop bay is open. */
  chop: { vehicle: string; completesAt: number } | null;
  /** When you last rested at the Safe House, or null if you never have. */
  lastRestedAt: number | null;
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

/**
 * Build facilities: a grid of places, the surface on top and the base below, with empty dig sites still to
 * build. Every picture is a link to its page. The pictures carry no text; the labels and status lines are
 * drawn here from live data.
 */
export function WorkshopGrid({ perHour, heat, skillPoints, status, chop, lastRestedAt }: WorkshopGridProps) {
  const now = useNow();
  const lines = placeLines({ crib: status.crib, garage: status.garage, chop, lastRestedAt, perHour, skillPoints, heat, now });
  const cellH = (GRID.h - GRID.gap * (GRID.rows - 1)) / GRID.rows;
  const dig = digCells();

  return (
    <section className="hub" aria-label="Build facilities">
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

          {dig.map((cell) => (
            <div key={`${cell.row}:${cell.col}`} className="hub-dig" style={place(gridRect(cell.row, cell.col))} aria-hidden="true">
              <i>+</i>
              <span>Dig site</span>
            </div>
          ))}

          <div className="hub-strip">
            <h1 className="hub-title">Build facilities</h1>
            <div className="hub-strip-right">
              <div className="hub-stats">
                <span><b>{GRID_PLACES.length}</b> built</span>
                <span><b>{dig.length}</b> dig sites</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
