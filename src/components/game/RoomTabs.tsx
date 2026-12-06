"use client";

import Link from "next/link";
import { HUB_TABS, type HubTabKey } from "@/server/catalog/hub";

/**
 * The room bar shown at the top of every room screen: a way back to the hub, then Crib, Squad, Garage
 * and Corner. A room that is part of the screen you are on switches in place (`local`); the others
 * are links, so the bar works the same everywhere.
 */
export function RoomTabs({
  active,
  local = {},
}: {
  /** The room you are in, or null when the screen is not a room. */
  active: HubTabKey | null;
  /** Rooms that live on this same screen: clicking one switches the view instead of loading a page. */
  local?: Partial<Record<HubTabKey, () => void>>;
}) {
  return (
    <nav className="room-tabs" aria-label="Headquarters rooms">
      <Link className="room-home" href="/city">‹ HQ</Link>
      {HUB_TABS.map((tab) => {
        const current = active === tab.key ? "page" : undefined;
        const pick = local[tab.key];
        return pick ? (
          <button key={tab.key} type="button" aria-current={current} onClick={pick}>
            {tab.label}
          </button>
        ) : (
          <Link key={tab.key} href={tab.href} aria-current={current}>
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
