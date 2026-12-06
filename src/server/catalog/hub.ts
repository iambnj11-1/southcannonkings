/**
 * The Mission Control picture and where things sit on it. Positions are percentages of the picture
 * so they scale with it. They were measured from `src/assets/hub/hub-plate.webp`; if that art is
 * redrawn, only the numbers in this file change.
 */
export interface HubRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Pixel size of the picture. Its shape sets the shape of the whole hub. */
export const HUB_IMAGE = { width: 1376, height: 768 } as const;

export type HubRoomKey = "crib" | "garage";

export interface HubRoom {
  key: HubRoomKey;
  label: string;
  rect: HubRect;
}

/** Rooms that are built and lit in the picture. */
export const HUB_ROOMS: HubRoom[] = [
  { key: "crib", label: "The Crib", rect: { x: 36.6, y: 16.9, w: 30.3, h: 28.0 } },
  { key: "garage", label: "Garage", rect: { x: 0, y: 48.8, w: 35.1, h: 27.3 } },
];

/** Empty, not-yet-dug rooms in the picture. Nothing is behind them yet. */
export const HUB_LOCKED: HubRect[] = [
  { x: 68.0, y: 0, w: 29.8, h: 25.4 },
  { x: 73.0, y: 29.3, w: 27.0, h: 14.3 },
  { x: 37.1, y: 49.2, w: 29.4, h: 18.1 },
  { x: 70.3, y: 51.4, w: 29.7, h: 18.2 },
  { x: 38.5, y: 81.0, w: 33.4, h: 19.0 },
];

/** Where each tab and room opens. A tab is a link, so the tabs here and the room clicks always agree. */
export const HUB_LINKS = {
  crib: "/turf?tab=crib",
  squad: "/turf?tab=crew",
  garage: "/inventory?tab=whip",
  raids: "/turf?tab=crew",
  corner: "/cannon-corner",
  safeHouse: "/safe-house",
  chopShop: "/chop-shop",
} as const;

export const TURF_TABS = ["income", "crib", "crew"] as const;
export type TurfTab = (typeof TURF_TABS)[number];
export const INVENTORY_TABS = ["gear", "whip", "items"] as const;
export type InventoryTab = (typeof INVENTORY_TABS)[number];

export type HubTabKey = "crib" | "squad" | "garage" | "corner";

/** The room tabs, in order. The hub and every room screen show this same list. */
export const HUB_TABS: readonly { key: HubTabKey; label: string; href: string }[] = [
  { key: "crib", label: "Crib", href: HUB_LINKS.crib },
  { key: "squad", label: "Squad", href: HUB_LINKS.squad },
  { key: "garage", label: "Garage", href: HUB_LINKS.garage },
  { key: "corner", label: "Corner", href: HUB_LINKS.corner },
];

/** Which room a Turf tab shows. Income is the Turf screen itself, not a room. */
export function roomForTurfTab(tab: TurfTab): HubTabKey | null {
  return tab === "crib" ? "crib" : tab === "crew" ? "squad" : null;
}

/** Which room an Inventory tab shows. Gear and Items are not rooms. */
export function roomForInventoryTab(tab: InventoryTab): HubTabKey | null {
  return tab === "whip" ? "garage" : null;
}

/** Turns a `?tab=` value into a tab, falling back when it is missing or unknown. */
export function pickTab<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}
