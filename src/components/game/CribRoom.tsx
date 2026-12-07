"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import cribArt from "@/assets/hub/room-crib-1.webp";
import { CribPanel } from "@/components/game/CribPanel";
import { RaidWatchPanel } from "@/components/game/RaidWatchPanel";
import { RestPanel } from "@/components/game/RestPanel";
import { RoomTabs } from "@/components/game/RoomTabs";
import { useToast } from "@/components/shared/useToast";
import { CRIB_LEVELS, findCribLevel } from "@/server/catalog/crib";
import type { HubRect } from "@/server/catalog/hub";
import { CRIB_HOTSPOTS, CRIB_IMAGE, CRIB_PANEL_TITLES, pinOf, type CribHotspot, type CribPanelKey } from "@/server/catalog/rooms";
import type { CribState, RiskSummary } from "@/server/engine/crib-math";
import { formatCountdown, type RaidClock } from "@/server/engine/hub-math";
import type { RaidReport } from "@/server/engine/raid-report";

export interface CribRoomProps {
  level: number;
  cash: number;
  bank: number;
  crib: CribState;
  risk: RiskSummary;
  raid: RaidClock;
  reports: RaidReport[];
  lastRestedAt: number | null;
  perHour: number;
}

const place = (rect: HubRect): CSSProperties => ({ left: `${rect.x}%`, top: `${rect.y}%`, width: `${rect.w}%`, height: `${rect.h}%` });

/** Where a pin sits inside the first area of its object, as percentages of that area. */
function pinStyle(spot: CribHotspot): CSSProperties {
  const rect = spot.rects[0];
  const pin = pinOf(spot);
  return { left: `${((pin.x - rect.x) / rect.w) * 100}%`, top: `${((pin.y - rect.y) / rect.h) * 100}%` };
}

/**
 * The crib as a room you click around in. Each object is one thing the crib does: the table is the bank,
 * the windows are security, the couch is rest, the radio watches for raids, the map is your turf, the
 * right door moves you up to a better place, and the left door goes back to HQ. The server still decides
 * everything; this only shows the screens that already exist.
 */
export function CribRoom({ level, cash, bank, crib, risk, raid, reports, lastRestedAt, perHour }: CribRoomProps) {
  const [open, setOpen] = useState<CribPanelKey | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const { toast, show } = useToast();

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const home = findCribLevel(crib.level) ?? CRIB_LEVELS[0];

  return (
    <div className="home-hub room-view">
      <div className="hub-stage" style={{ "--ratio": CRIB_IMAGE.width / CRIB_IMAGE.height } as CSSProperties}>
        <div className="hub-ambient" aria-hidden="true" style={{ backgroundImage: `url(${cribArt.src})` }} />
        <div className="hub-scene">
          <img className="hub-art" src={cribArt.src} width={CRIB_IMAGE.width} height={CRIB_IMAGE.height} alt="Your crib: a boarded-up room with a worn couch, a folding table, a radio and a map on the wall." />

          {CRIB_HOTSPOTS.map((spot) =>
            spot.rects.map((rect, index) => {
              const pin = index === 0 ? <span className="spot-pin" style={pinStyle(spot)}>{spot.label}{spot.key === "map" && perHour > 0 ? ` · $${perHour.toLocaleString()}/hr` : ""}</span> : null;
              if (spot.action.kind === "link") {
                return (
                  <Link key={`${spot.key}-${index}`} className="spot" href={spot.action.href} style={place(rect)} aria-label={spot.label}>
                    {pin}
                  </Link>
                );
              }
              const panel = spot.action.panel;
              return (
                <button
                  key={`${spot.key}-${index}`}
                  type="button"
                  className="spot"
                  style={place(rect)}
                  aria-label={spot.label}
                  aria-pressed={open === panel}
                  onClick={() => setOpen(open === panel ? null : panel)}
                >
                  {pin}
                </button>
              );
            }),
          )}

          <RoomTabs active="crib" />

          <div className="hub-corner room-corner">
            <span>The Crib</span>
            <span><b>{home.name}</b></span>
            <button type="button" className={reports.length > 0 ? "room-chip hot" : "room-chip"} onClick={() => setOpen("raids")}>
              {reports.length > 0
                ? "Raid report waiting"
                : raid.kind === "countdown"
                  ? `Next raid check ${now === null ? "…" : formatCountdown(raid.at - now)}`
                  : raid.kind === "grace"
                    ? `Raids begin at Level ${raid.level}`
                    : "Raid watch starting"}
            </button>
          </div>
        </div>
      </div>

      {open && (
        <aside className="station" aria-label={CRIB_PANEL_TITLES[open]}>
          <div className="station-head">
            <h2>{CRIB_PANEL_TITLES[open]}</h2>
            <button type="button" className="station-close" aria-label="Close" onClick={() => setOpen(null)}>✕</button>
          </div>
          {open === "bank" && <CribPanel only="bank" crib={crib} cash={cash} bank={bank} level={level} show={show} />}
          {open === "security" && <CribPanel only="security" crib={crib} cash={cash} bank={bank} level={level} show={show} />}
          {open === "home" && <CribPanel only="home" crib={crib} cash={cash} bank={bank} level={level} show={show} />}
          {open === "rest" && <RestPanel lastRestedAt={lastRestedAt} show={show} />}
          {open === "raids" && <RaidWatchPanel risk={risk} raid={raid} reports={reports} />}
        </aside>
      )}
      {toast}
    </div>
  );
}
