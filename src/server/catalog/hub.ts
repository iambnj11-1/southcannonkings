/** A rectangle as percentages of the picture or screen it sits on, so it scales with it. */
export interface HubRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * The hub is a grid of pictures: `GRID.cols` cells across and `GRID.rows` levels down. Row 0 is the
 * surface (places you go out to) and the rows below it are underground (rooms at the base). The numbers
 * are pixels on a 1920 by 1080 canvas; everything is turned into percentages, so it scales to any screen.
 * The strip across the top (above `GRID.y`) holds the tabs, income and timers.
 */
export const GRID = { canvasW: 1920, canvasH: 1080, cols: 6, rows: 4, x: 72, y: 76, w: 1824, h: 984, gap: 6 } as const;

export const GRID_ROW_LABELS = ["Surface", "Level 1", "Level 2", "Level 3"] as const;

/** Where each tab and room opens. A tab is a link, so the tabs here and the room clicks always agree. */
export const HUB_LINKS = {
  crib: "/crib",
  garage: "/garage",
  raids: "/crib",
  corner: "/cannon-corner",
  safeHouse: "/safe-house",
  chopShop: "/chop-shop",
} as const;

/** The HQ overview picture, and the two lit rooms in it (positions are percentages of the picture). */
export const HQ_IMAGE = { width: 1376, height: 768 } as const;
export const HQ_ROOMS: readonly { key: "crib" | "garage"; label: string; href: string; rect: HubRect }[] = [
  { key: "crib", label: "The Crib", href: HUB_LINKS.crib, rect: { x: 36.6, y: 16.9, w: 30.3, h: 28.0 } },
  { key: "garage", label: "Garage", href: HUB_LINKS.garage, rect: { x: 0, y: 48.8, w: 35.1, h: 27.3 } },
];

export type GridKey = "hq" | "eastside" | "airfield" | "lounge" | "chop" | "crib" | "garage" | "armory" | "gym" | "heat";

export interface GridPlace {
  key: GridKey;
  /** The label on the picture. */
  label: string;
  row: number;
  col: number;
  /** How many cells wide the picture is. */
  span: number;
  /** Where clicking it goes. */
  href: string;
}

const placePage = (key: GridKey) => `/place/${key}`;

/** Everything built in the base. Cells not listed here are dig sites. */
export const GRID_PLACES: readonly GridPlace[] = [
  { key: "hq", label: "South Cannon HQ", row: 0, col: 0, span: 2, href: placePage("hq") },
  { key: "eastside", label: "Eastside Turf", row: 0, col: 2, span: 1, href: placePage("eastside") },
  { key: "airfield", label: "Airfield", row: 0, col: 3, span: 1, href: placePage("airfield") },
  { key: "lounge", label: "Sky Lounge", row: 0, col: 4, span: 1, href: placePage("lounge") },
  { key: "chop", label: "The Chop", row: 0, col: 5, span: 1, href: placePage("chop") },
  { key: "crib", label: "Crib", row: 1, col: 0, span: 2, href: HUB_LINKS.crib },
  { key: "garage", label: "Garage", row: 1, col: 2, span: 2, href: HUB_LINKS.garage },
  { key: "armory", label: "Armory", row: 1, col: 4, span: 2, href: placePage("armory") },
  { key: "gym", label: "Gym", row: 2, col: 0, span: 2, href: placePage("gym") },
  { key: "heat", label: "Heat", row: 2, col: 2, span: 2, href: placePage("heat") },
];

/** A cell or a run of cells as percentages of the 1920 by 1080 canvas. */
export function gridRect(row: number, col: number, span = 1): HubRect {
  const cellW = (GRID.w - GRID.gap * (GRID.cols - 1)) / GRID.cols;
  const cellH = (GRID.h - GRID.gap * (GRID.rows - 1)) / GRID.rows;
  return {
    x: ((GRID.x + col * (cellW + GRID.gap)) / GRID.canvasW) * 100,
    y: ((GRID.y + row * (cellH + GRID.gap)) / GRID.canvasH) * 100,
    w: ((span * cellW + (span - 1) * GRID.gap) / GRID.canvasW) * 100,
    h: (cellH / GRID.canvasH) * 100,
  };
}

/** Every empty cell, in reading order. */
export function digCells(): { row: number; col: number }[] {
  const taken = new Set<string>();
  for (const place of GRID_PLACES) for (let c = place.col; c < place.col + place.span; c++) taken.add(`${place.row}:${c}`);
  const cells: { row: number; col: number }[] = [];
  for (let row = 0; row < GRID.rows; row++) for (let col = 0; col < GRID.cols; col++) if (!taken.has(`${row}:${col}`)) cells.push({ row, col });
  return cells;
}
