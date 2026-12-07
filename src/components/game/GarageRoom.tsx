"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import garageArt from "@/assets/hub/room-garage.webp";
import { WhipPanel } from "@/components/game/WhipPanel";
import { useToast } from "@/components/shared/useToast";
import type { HubRect } from "@/server/catalog/hub";
import { GARAGE_HOTSPOTS, GARAGE_IMAGE, pinOf, type GarageHotspot } from "@/server/catalog/rooms";
import type { Car } from "@/server/engine/car-math";
import { chopBay, formatCountdown } from "@/server/engine/hub-math";

export interface GarageRoomProps {
  cars: Car[];
  cash: number;
  energy: number;
  stealOdds: number;
  garage: number;
  /** The ride you are driving, as a line of text. */
  rideLine: string;
  /** The teardown in progress, or null when the chop bay is open. */
  chop: { vehicle: string; completesAt: number } | null;
}

const place = (rect: HubRect): CSSProperties => ({ left: `${rect.x}%`, top: `${rect.y}%`, width: `${rect.w}%`, height: `${rect.h}%` });

/** Where a pin sits inside the first area of its object, as percentages of that area. */
function pinStyle(spot: GarageHotspot): CSSProperties {
  const rect = spot.rects[0];
  const pin = pinOf(spot);
  return { left: `${((pin.x - rect.x) / rect.w) * 100}%`, top: `${((pin.y - rect.y) / rect.h) * 100}%` };
}

/**
 * The garage as a room you click around in: the bike opens your personal garage, the workbench goes to the
 * Chop Shop, the shelves go to your items, and the doorway goes back to HQ.
 */
export function GarageRoom({ cars, cash, energy, stealOdds, garage, rideLine, chop }: GarageRoomProps) {
  const [open, setOpen] = useState(true);
  const [now, setNow] = useState<number | null>(null);
  const { toast, show } = useToast();

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const bay = chopBay(chop, now ?? 0);
  const bayText =
    now === null ? "…" : bay.kind === "open" ? "Chop bay open" : bay.kind === "running" ? `${bay.vehicle} · ${formatCountdown(bay.remaining)}` : `${bay.vehicle} · Claim`;

  return (
    <div className="home-hub room-view">
      <div className="hub-stage cover" style={{ "--ratio": GARAGE_IMAGE.width / GARAGE_IMAGE.height } as CSSProperties}>
        <div className="hub-ambient" aria-hidden="true" style={{ backgroundImage: `url(${garageArt.src})` }} />
        <div className="hub-scene">
          <img className="hub-art" src={garageArt.src} width={GARAGE_IMAGE.width} height={GARAGE_IMAGE.height} alt="Your garage: a bare concrete room with a workbench, shelves and a bike against the wall." />

          {GARAGE_HOTSPOTS.map((spot) =>
            spot.rects.map((rect, index) => {
              const pin = index === 0 ? <span className="spot-pin" style={pinStyle(spot)}>{spot.label}</span> : null;
              if (spot.action.kind === "link") {
                return (
                  <Link key={`${spot.key}-${index}`} className="spot quiet" href={spot.action.href} style={place(rect)} aria-label={spot.label}>
                    {pin}
                  </Link>
                );
              }
              return (
                <button key={`${spot.key}-${index}`} type="button" className="spot quiet" style={place(rect)} aria-label={spot.label} aria-pressed={open} onClick={() => setOpen((value) => !value)}>
                  {pin}
                </button>
              );
            }),
          )}

        </div>
        <div className="hub-corner room-corner">
          <span>The Garage</span>
          <span><b>{rideLine}</b></span>
          <Link className="room-chip" href="/chop-shop">{bayText}</Link>
        </div>
      </div>

      {open && (
        <aside className="station" aria-label="Personal garage">
          <div className="station-head">
            <h2>Personal garage</h2>
            <button type="button" className="station-close" aria-label="Close" onClick={() => setOpen(false)}>✕</button>
          </div>
          <WhipPanel cars={cars} cash={cash} energy={energy} stealOdds={stealOdds} garage={garage} show={show} />
        </aside>
      )}
      {toast}
    </div>
  );
}
