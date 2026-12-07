"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { DeathScreen } from "@/components/game/DeathScreen";
import { HealthBanner } from "@/components/game/HealthBanner";
import { HeatBanner } from "@/components/game/HeatBanner";
import { PlayerBar } from "@/components/game/PlayerBar";
import { NAV, activeNav } from "@/server/catalog/nav";

/**
 * The frame around every screen: one sticky bar on top with the sections and the player's status. Hover a
 * section to see its options. Screens that cannot hover (phones, tablets, narrow windows) get a row of the
 * current section's options under the bar instead. The page itself scrolls underneath.
 */
export function GameShell({
  character,
  children,
}: {
  character: Record<string, unknown> | null;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const { section, sub } = activeNav(pathname);
  const current = NAV.find((entry) => entry.key === section);
  const dead = character?.status === "dead";

  return (
    <div className="game-shell">
      <div className="game-main">
        <header className="topbar">
          <div className="topbar-row">
            <Link className="topbar-brand" href="/city" aria-label="South Cannon Kings HQ">SCK</Link>
            <nav className="topnav" aria-label="Primary">
              {NAV.map((entry) => (
                <div className="topnav-item" key={entry.key}>
                  <Link href={entry.href} className={entry.key === section ? "active" : undefined} aria-current={entry.key === section ? "page" : undefined}>
                    {entry.label}
                  </Link>
                  {entry.sub.length > 0 && (
                    <div className="navdrop" role="menu" aria-label={`${entry.label} options`}>
                      {entry.sub.map((item) => (
                        <Link key={item.key} href={item.href} role="menuitem" className={entry.key === section && item.key === sub ? "active" : undefined}>
                          <strong>{item.label}</strong>
                          <small>{item.blurb}</small>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </nav>
            <PlayerBar
              player={{
                name: String(character?.name ?? "Marcus King"),
                level: Number(character?.level ?? 1),
                xp: Number(character?.xp ?? 0),
                cash: Number(character?.cash ?? 0),
                bank: Number(character?.bank_cash ?? 0),
                health: Number(character?.health ?? 0),
                maxHealth: Number(character?.max_health ?? 100),
                energy: Number(character?.energy ?? 0),
                maxEnergy: Number(character?.max_energy ?? 100),
                energySyncedAt: Number(character?.energy_synced_at ?? 0),
                heat: Number(character?.heat ?? 0),
                reputation: Number(character?.reputation ?? 0),
                jailUntil: character?.status === "jail" && character?.status_until ? Number(character.status_until) : 0,
                lastRestedAt: character?.last_rested_at ? Number(character.last_rested_at) : null,
              }}
            />
          </div>
          {current && current.sub.length > 0 && (
            <nav className="subnav" aria-label={`${current.label} menu`}>
              {current.sub.map((item) => (
                <Link key={item.key} href={item.href} className={item.key === sub ? "active" : undefined} aria-current={item.key === sub ? "page" : undefined}>
                  {item.label}
                </Link>
              ))}
            </nav>
          )}
        </header>
        {!dead && <HealthBanner health={Number(character?.health ?? 100)} maxHealth={Number(character?.max_health ?? 100)} />}
        {!dead && <HeatBanner heat={Number(character?.heat ?? 0)} syncedAt={Number(character?.heat_synced_at ?? 0)} />}
        <main className="game-content">{dead && pathname !== "/memorial" ? <DeathScreen name={String(character?.name ?? "You")} /> : children}</main>
      </div>
    </div>
  );
}
