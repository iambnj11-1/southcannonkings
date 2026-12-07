import type { HubRect } from "@/server/catalog/hub";

/**
 * Room scenes: a room picture, and the objects in it you can click. Positions are percentages of the
 * picture, measured from `src/assets/hub/room-crib-1.webp` (cropped to the room, no black border).
 * If the art is redrawn, only the numbers here change.
 */
export const CRIB_IMAGE = { width: 1177, height: 629 } as const;

/** Objects that open a panel on the same screen. */
export type CribPanelKey = "bank" | "security" | "home" | "rest" | "raids";

export interface CribHotspot {
  key: string;
  /** The label on the object's pin. */
  label: string;
  /** What clicking does: open a panel here, or go to another screen. */
  action: { kind: "panel"; panel: CribPanelKey } | { kind: "link"; href: string };
  /** The clickable area(s). An object like the two windows can have more than one. */
  rects: HubRect[];
  /** Where the pin sits. Defaults to the middle of the first area. */
  pin?: { x: number; y: number };
}

export const CRIB_HOTSPOTS: CribHotspot[] = [
  { key: "table", label: "Bank", action: { kind: "panel", panel: "bank" }, rects: [{ x: 36.7, y: 73.1, w: 18.8, h: 22.3 }] },
  {
    key: "windows",
    label: "Security",
    action: { kind: "panel", panel: "security" },
    rects: [
      { x: 20.3, y: 28.6, w: 16.1, h: 41.3 },
      { x: 41.8, y: 35.0, w: 17.0, h: 31.8 },
    ],
    pin: { x: 38.0, y: 50.0 },
  },
  { key: "couch", label: "Rest", action: { kind: "panel", panel: "rest" }, rects: [{ x: 56.2, y: 67.6, w: 32.0, h: 25.4 }] },
  { key: "radio", label: "Raid watch", action: { kind: "panel", panel: "raids" }, rects: [{ x: 10.5, y: 57.2, w: 9.2, h: 14.3 }] },
  { key: "map", label: "Turf", action: { kind: "link", href: "/turf" }, rects: [{ x: 61.9, y: 33.4, w: 20.1, h: 29.7 }] },
  { key: "door-right", label: "Move up", action: { kind: "panel", panel: "home" }, rects: [{ x: 92.9, y: 31.0, w: 5.1, h: 64.4 }] },
  { key: "door-left", label: "HQ", action: { kind: "link", href: "/city" }, rects: [{ x: 2.0, y: 31.0, w: 5.6, h: 66.0 }] },
];

/** The middle of a hotspot's pin, as percentages of the picture. */
export function pinOf(spot: CribHotspot) {
  if (spot.pin) return spot.pin;
  const first = spot.rects[0];
  return { x: first.x + first.w / 2, y: first.y + first.h / 2 };
}

/** The title of each panel. */
export const CRIB_PANEL_TITLES: Record<CribPanelKey, string> = {
  bank: "Bank",
  security: "Security",
  home: "Move up",
  rest: "Rest",
  raids: "Raid watch",
};
