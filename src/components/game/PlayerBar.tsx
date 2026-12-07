"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import marcusKing from "@/assets/characters/marcus-king.webp";
import { EnergyStat } from "@/components/game/EnergyStat";
import { RecoveryTimer } from "@/components/game/RecoveryTimer";
import { heatBand } from "@/server/engine/hub-math";

export interface PlayerSummary {
  name: string;
  level: number;
  xp: number;
  cash: number;
  bank: number;
  health: number;
  maxHealth: number;
  energy: number;
  maxEnergy: number;
  energySyncedAt: number;
  heat: number;
  reputation: number;
  jailUntil: number;
  lastRestedAt: number | null;
}

/**
 * The player's status in one small area: the four numbers you check all the time sit in the bar, and
 * everything else opens from the name. The server stays in charge of every number.
 */
export function PlayerBar({ player }: { player: PlayerSummary }) {
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const jailed = now !== null && player.jailUntil > now;
  const band = heatBand(player.heat);

  return (
    <div className="player-bar">
      <button type="button" className="player-chip" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((value) => !value)}>
        <img src={marcusKing.src} alt="" />
        <span>
          <small>{player.name}</small>
          <strong>Lv {player.level}</strong>
        </span>
      </button>

      <div className="pb-stat cash">
        <span>Cash</span>
        <strong>${player.cash.toLocaleString()}</strong>
      </div>
      <div className="pb-stat">
        <span>Health</span>
        <strong>{player.health} / {player.maxHealth}</strong>
      </div>
      <div className="pb-stat">
        <span>Energy</span>
        <EnergyStat energy={player.energy} maxEnergy={player.maxEnergy} syncedAt={player.energySyncedAt} />
      </div>
      <div className="pb-stat heat">
        <span>Heat</span>
        <strong>{player.heat}%</strong>
      </div>
      {jailed && (
        <Link className="pb-jail" href="/jail" role="status">
          <span>Jail</span>
          <strong>{Math.max(1, Math.ceil((player.jailUntil - (now ?? 0)) / 60000))}m</strong>
        </Link>
      )}

      {open && (
        <>
          <button type="button" className="player-scrim" aria-label="Close player menu" onClick={() => setOpen(false)} />
          <div className="player-menu" role="dialog" aria-label="Player details">
            <dl>
              <div><dt>Bank</dt><dd>${player.bank.toLocaleString()}</dd></div>
              <div><dt>Level</dt><dd>{player.level} · {player.xp} XP</dd></div>
              <div><dt>Rep</dt><dd>{player.reputation}</dd></div>
              <div><dt>Heat</dt><dd>{player.heat}%{band !== "Clear" ? ` · ${band}` : ""}</dd></div>
              <div><dt>Rest</dt><dd><RecoveryTimer lastRestedAt={player.lastRestedAt} /></dd></div>
              <div><dt>District</dt><dd>South Cannon · Downtown locked</dd></div>
            </dl>
            <Link className="btn-link solid" href="/character?view=profile" onClick={() => setOpen(false)}>
              Profile
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
