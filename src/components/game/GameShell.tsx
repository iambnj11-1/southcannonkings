"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import marcusKing from "@/assets/characters/marcus-king.webp";
import { EnergyStat } from "@/components/game/EnergyStat";
import { RecoveryTimer } from "@/components/game/RecoveryTimer";

const navigation = [
  { href: "/city", label: "Home", short: "Home", also: ["/safe-house", "/cannon-corner", "/character"] },
  { href: "/jobs", label: "Jobs", short: "Jobs", also: ["/chop-shop"] },
  { href: "/fight", label: "Fight", short: "Fight", also: [] as string[] },
  { href: "/inventory", label: "Inventory", short: "Inventory", also: ["/gear"] },
  { href: "/turf", label: "Turf", short: "Turf", also: [] as string[] },
];

export function GameShell({
  character,
  children,
}: {
  character: Record<string, unknown> | null;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const level = Number(character?.level ?? 1);
  const xp = Number(character?.xp ?? 0);
  const heat = Number(character?.heat ?? 0);
  const heatBand = heat >= 85 ? "Locked Target" : heat >= 70 ? "Critical" : heat >= 50 ? "Hot" : heat >= 30 ? "Watched" : "";
  const jailUntil = character?.status_until ? Number(character.status_until) : 0;
  const reputation = Number(character?.reputation ?? 0);
  const reputationBand = reputation >= 250 ? "Known" : reputation >= 100 ? "Connected" : reputation >= 25 ? "Recognized" : "";
  const isActive = (item: (typeof navigation)[number]) =>
    pathname === item.href || item.also.includes(pathname);

  return (
    <div className="game-shell">
      <aside className="desktop-sidebar">
        <Link className="sidebar-brand" href="/" aria-label="South Cannon Kings home">
          <span>SCK</span>
          <strong>South Cannon<br />Kings</strong>
        </Link>
        <nav aria-label="Primary">
          {navigation.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={isActive(item) ? "nav-item active" : "nav-item"}
              aria-current={isActive(item) ? "page" : undefined}
            >
              <span className="nav-icon" aria-hidden="true" />
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="district-status">
          <span>District</span>
          <strong>South Cannon</strong>
          <small>Downtown locked</small>
        </div>
      </aside>

      <div className="game-main">
        <header className="game-hud" aria-label="Player status">
          <Link className="hud-player" href="/character" aria-label="View Marcus King">
            <img src={marcusKing.src} alt="" />
            <span>
              <small>Marcus King</small>
              <strong>Founder</strong>
            </span>
          </Link>
          <div className="hud-resource cash">
            <span>Cash</span>
            <strong>${Number(character?.cash ?? 0).toLocaleString()}</strong>
          </div>
          <div className="hud-resource">
            <span>Bank</span>
            <strong>${Number(character?.bank_cash ?? 0).toLocaleString()}</strong>
          </div>
          <div className="hud-resource">
            <span>Health</span>
            <strong>{Number(character?.health ?? 0)} / {Number(character?.max_health ?? 100)}</strong>
          </div>
          <div className="hud-resource">
            <span>Energy</span>
            <EnergyStat
              energy={Number(character?.energy ?? 0)}
              maxEnergy={Number(character?.max_energy ?? 100)}
              syncedAt={Number(character?.energy_synced_at ?? 0)}
            />
            <RecoveryTimer lastRestedAt={character?.last_rested_at ? Number(character.last_rested_at) : null} />
          </div>
          <div className="hud-resource heat">
            <span>{heatBand ? `Heat · ${heatBand}` : "Heat"}</span>
            <strong>{heat}%</strong>
          </div>
          <div className="hud-resource">
            <span>{reputationBand ? `Rep · ${reputationBand}` : "Rep"}</span>
            <strong>{reputation}</strong>
          </div>
          <div className="hud-resource level">
            <span>Level {level}</span>
            <strong>{jailUntil > Date.now() ? "Jail · " + Math.ceil((jailUntil - Date.now()) / 60000) + "m" : `${xp} XP`}</strong>
          </div>
        </header>
        <main className="game-content">{children}</main>
      </div>

      <nav className="mobile-nav" aria-label="Primary">
        {navigation.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={isActive(item) ? "mobile-nav-item active" : "mobile-nav-item"}
            aria-current={isActive(item) ? "page" : undefined}
          >
            <span aria-hidden="true" />
            {item.short}
          </Link>
        ))}
      </nav>
    </div>
  );
}
