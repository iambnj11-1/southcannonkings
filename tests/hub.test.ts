import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { RAID_MIN_LEVEL, RAID_WINDOW_MS } from "@/server/catalog/raids";
import { PROPERTIES } from "@/server/catalog/properties";
import {
  GRID,
  GRID_PLACES,
  GRID_ROW_LABELS,
  HUB_LINKS,
  HUB_TABS,
  INVENTORY_TABS,
  TURF_TABS,
  digCells,
  gridRect,
  pickTab,
  roomForInventoryTab,
  roomForTurfTab,
  type HubRect,
} from "@/server/catalog/hub";
import { PLACES, PLACE_KEYS, findPlace } from "@/server/catalog/places";
import { SAFE_HOUSE_REST_COOLDOWN_MS } from "@/server/catalog/recovery";
import { chopBay, formatCountdown, heatBand, hubDay, incomePerHour, nextObjective, placeLines, raidClock, restStatus, roomStatus, withBayDone } from "@/server/engine/hub-math";
import { hourlyIncome } from "@/server/engine/turf-math";
import type { CrewMember } from "@/server/engine/crib-math";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const NOW = 10 * DAY;

describe("hubDay", () => {
  it("is Day 1 on the day you start and counts whole days after", () => {
    expect(hubDay(NOW, NOW)).toBe(1);
    expect(hubDay(NOW - (DAY - 1), NOW)).toBe(1);
    expect(hubDay(NOW - DAY, NOW)).toBe(2);
    expect(hubDay(NOW - 9 * DAY, NOW)).toBe(10);
  });

  it("never goes below 1, whatever the clock says", () => {
    expect(hubDay(0, NOW)).toBe(1);
    expect(hubDay(NaN, NOW)).toBe(1);
    expect(hubDay(NOW + DAY, NOW)).toBe(1);
  });
});

describe("incomePerHour", () => {
  it("is zero with nothing owned and ignores unknown properties", () => {
    expect(incomePerHour({})).toBe(0);
    expect(incomePerHour({ not_a_property: { quantity: 3, upgradeLevel: 2 } })).toBe(0);
  });

  it("adds income times quantity across properties at their upgrade levels", () => {
    const [first, second] = PROPERTIES;
    const expected = hourlyIncome(first, 2) * 3 + hourlyIncome(second, 1);
    expect(
      incomePerHour({
        [first.key]: { quantity: 3, upgradeLevel: 2 },
        [second.key]: { quantity: 1, upgradeLevel: 1 },
      }),
    ).toBe(expected);
    expect(expected).toBeGreaterThan(0);
  });
});

describe("raidClock", () => {
  it("has no raids below the raid level", () => {
    for (let level = 1; level < RAID_MIN_LEVEL; level++) {
      expect(raidClock({ level, lastCheckAt: NOW - HOUR, now: NOW })).toEqual({ kind: "grace", level: RAID_MIN_LEVEL });
    }
  });

  it("says the watch is starting when the clock has not begun", () => {
    expect(raidClock({ level: RAID_MIN_LEVEL, lastCheckAt: 0, now: NOW })).toEqual({ kind: "starting" });
    expect(raidClock({ level: RAID_MIN_LEVEL, lastCheckAt: NaN, now: NOW })).toEqual({ kind: "starting" });
  });

  it("counts down to three hours after the last check", () => {
    expect(raidClock({ level: 6, lastCheckAt: NOW - HOUR, now: NOW })).toEqual({ kind: "countdown", at: NOW - HOUR + RAID_WINDOW_MS });
  });

  it("never shows a time in the past", () => {
    expect(raidClock({ level: 6, lastCheckAt: NOW - 5 * HOUR, now: NOW })).toEqual({ kind: "countdown", at: NOW });
  });
});

describe("roomStatus", () => {
  const crew = (...entries: [string, number | null][]): CrewMember[] =>
    entries.map(([key, injuredUntil]) => ({ key, injuredUntil, rank: 1 }));

  it("names the crib by level and reports security", () => {
    expect(roomStatus({ cribLevel: 1, security: 0, crew: [], ride: null, now: NOW }).crib).toEqual({ title: "Back-room Apartment", line: "No security yet" });
    expect(roomStatus({ cribLevel: 2, security: 3, crew: [], ride: null, now: NOW }).crib).toEqual({ title: "Corner House", line: "Security 3" });
  });

  it("falls back to a plain name for an unknown crib level", () => {
    expect(roomStatus({ cribLevel: 99, security: 0, crew: [], ride: null, now: NOW }).crib.title).toBe("The Crib");
  });

  it("shows the ride you are driving, or that there is none", () => {
    expect(roomStatus({ cribLevel: 1, security: 0, crew: [], ride: "Old Bike", now: NOW }).garage).toEqual({ title: "Garage", line: "Riding: Old Bike" });
    expect(roomStatus({ cribLevel: 1, security: 0, crew: [], ride: null, now: NOW }).garage.line).toBe("No ride");
  });

  it("counts crew against the slots the crib allows and flags the hurt", () => {
    expect(roomStatus({ cribLevel: 1, security: 0, crew: [], ride: null, now: NOW }).squad.line).toBe("0/1 crew");
    expect(roomStatus({ cribLevel: 2, security: 0, crew: crew(["lil_dre", null], ["big_ro", null]), ride: null, now: NOW }).squad.line).toBe("2/2 crew");
    expect(roomStatus({ cribLevel: 3, security: 0, crew: crew(["lil_dre", NOW + 1], ["big_ro", NOW - 1]), ride: null, now: NOW }).squad.line).toBe("2/3 crew · 1 hurt");
  });
});

describe("nextObjective", () => {
  it("tells you to wait while a teardown is running, whatever else is true", () => {
    for (const cash of [0, 700, 5000]) {
      expect(nextObjective({ cash, securityLevel: 1, busy: true })).toMatchObject({ title: "Wait for the teardown", href: "/chop-shop" });
    }
  });

  it("walks the early Chop Shop path: earn, upgrade Security, earn, upgrade Tools", () => {
    expect(nextObjective({ cash: 100, securityLevel: 1, busy: false })).toMatchObject({ title: "Earn toward Security 2", action: "Take a job", href: "/jobs" });
    expect(nextObjective({ cash: 650, securityLevel: 1, busy: false })).toMatchObject({ title: "Upgrade your Chop Shop", href: "/chop-shop" });
    expect(nextObjective({ cash: 100, securityLevel: 2, busy: false })).toMatchObject({ title: "Earn toward Tools 2", href: "/jobs" });
    expect(nextObjective({ cash: 900, securityLevel: 2, busy: false })).toMatchObject({ title: "Improve Chop Shop Tools", href: "/chop-shop" });
  });

  it("says how much more you need, in whole dollars", () => {
    expect(nextObjective({ cash: 400, securityLevel: 1, busy: false }).detail).toContain("$250 more");
    expect(nextObjective({ cash: 880, securityLevel: 2, busy: false }).detail).toContain("$20 more");
  });
});

describe("restStatus", () => {
  it("is ready when you have never rested or the cooldown is over", () => {
    expect(restStatus(null, NOW)).toEqual({ ready: true, remaining: 0 });
    expect(restStatus(NOW - SAFE_HOUSE_REST_COOLDOWN_MS, NOW)).toEqual({ ready: true, remaining: 0 });
    expect(restStatus(NOW - SAFE_HOUSE_REST_COOLDOWN_MS - 1, NOW).ready).toBe(true);
  });

  it("counts down the rest of the cooldown", () => {
    expect(restStatus(NOW - 1000, NOW)).toEqual({ ready: false, remaining: SAFE_HOUSE_REST_COOLDOWN_MS - 1000 });
    expect(restStatus(NOW, NOW)).toEqual({ ready: false, remaining: SAFE_HOUSE_REST_COOLDOWN_MS });
  });
});

describe("chopBay", () => {
  it("is open with no teardown", () => {
    expect(chopBay(null, NOW)).toEqual({ kind: "open" });
  });

  it("is running until the finish time, then done until you claim it", () => {
    expect(chopBay({ vehicle: "Old-School Sedan", completesAt: NOW + 5000 }, NOW)).toEqual({ kind: "running", vehicle: "Old-School Sedan", remaining: 5000 });
    expect(chopBay({ vehicle: "Old-School Sedan", completesAt: NOW }, NOW)).toEqual({ kind: "done", vehicle: "Old-School Sedan" });
    expect(chopBay({ vehicle: "Old-School Sedan", completesAt: NOW - 60_000 }, NOW)).toEqual({ kind: "done", vehicle: "Old-School Sedan" });
  });
});

describe("withBayDone", () => {
  const wait = nextObjective({ cash: 100, securityLevel: 1, busy: true });

  it("swaps in a claim hint only when the teardown is finished", () => {
    expect(withBayDone(wait, { kind: "done", vehicle: "Old-School Sedan" })).toEqual({
      title: "Claim your teardown",
      detail: "Old-School Sedan is done. Collect the payout.",
      action: "Claim",
      href: "/chop-shop",
    });
    expect(withBayDone(wait, { kind: "running", vehicle: "Old-School Sedan", remaining: 5000 })).toBe(wait);
    expect(withBayDone(wait, { kind: "open" })).toBe(wait);
  });
});

describe("formatCountdown", () => {
  it("formats minutes and hours and never goes negative", () => {
    expect(formatCountdown(0)).toBe("0:00");
    expect(formatCountdown(-5000)).toBe("0:00");
    expect(formatCountdown(59_000)).toBe("0:59");
    expect(formatCountdown(61_000)).toBe("1:01");
    expect(formatCountdown(3_661_000)).toBe("1:01:01");
    expect(formatCountdown(2 * HOUR + 1)).toBe("2:00:01");
  });
});

const overlaps = (a: HubRect, b: HubRect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe("hub grid", () => {
  const cells: { name: string; rect: HubRect }[] = [
    ...GRID_PLACES.map((place) => ({ name: place.key, rect: gridRect(place.row, place.col, place.span) })),
    ...digCells().map((cell) => ({ name: `dig ${cell.row}:${cell.col}`, rect: gridRect(cell.row, cell.col) })),
  ];

  it("is six across and four deep, with a label for each level starting at the surface", () => {
    expect(GRID.cols).toBe(6);
    expect(GRID.rows).toBe(4);
    expect(GRID_ROW_LABELS).toHaveLength(GRID.rows);
    expect(GRID_ROW_LABELS[0]).toBe("Surface");
  });

  it("keeps every place inside the grid and inside the canvas", () => {
    for (const place of GRID_PLACES) {
      expect(place.row).toBeGreaterThanOrEqual(0);
      expect(place.row).toBeLessThan(GRID.rows);
      expect(place.col).toBeGreaterThanOrEqual(0);
      expect(place.span).toBeGreaterThanOrEqual(1);
      expect(place.col + place.span).toBeLessThanOrEqual(GRID.cols);
    }
    for (const { rect } of cells) {
      expect(rect.x).toBeGreaterThanOrEqual(0);
      expect(rect.y).toBeGreaterThanOrEqual(0);
      expect(rect.x + rect.w).toBeLessThanOrEqual(100.0001);
      expect(rect.y + rect.h).toBeLessThanOrEqual(100.0001);
    }
  });

  it("leaves room above the grid for the strip of tabs and timers", () => {
    expect(gridRect(0, 0).y).toBeGreaterThan(5.9);
  });

  it("covers every cell exactly once: pictures plus dig sites make 24", () => {
    const covered = GRID_PLACES.reduce((sum, place) => sum + place.span, 0) + digCells().length;
    expect(covered).toBe(GRID.cols * GRID.rows);
    expect(digCells()).toHaveLength(8);
  });

  it("never lets two cells overlap, so every click lands on one thing", () => {
    for (let i = 0; i < cells.length; i++) {
      for (let j = i + 1; j < cells.length; j++) expect(overlaps(cells[i].rect, cells[j].rect), `${cells[i].name} overlaps ${cells[j].name}`).toBe(false);
    }
  });

  it("gives each place a unique key and a label", () => {
    expect(new Set(GRID_PLACES.map((place) => place.key)).size).toBe(GRID_PLACES.length);
    for (const place of GRID_PLACES) expect(place.label.length).toBeGreaterThan(0);
  });

  it("puts the outdoor places on the surface and the base rooms underground", () => {
    const rowOf = (key: string) => GRID_PLACES.find((place) => place.key === key)!.row;
    for (const key of ["hq", "eastside", "airfield", "lounge", "chop"]) expect(rowOf(key)).toBe(0);
    for (const key of ["crib", "garage", "armory", "gym", "heat"]) expect(rowOf(key)).toBeGreaterThan(0);
  });

  it("links the crib and garage to their own screens and every other place to its page", () => {
    const hrefOf = (key: string) => GRID_PLACES.find((place) => place.key === key)!.href;
    expect(hrefOf("crib")).toBe(HUB_LINKS.crib);
    expect(hrefOf("garage")).toBe(HUB_LINKS.garage);
    for (const place of GRID_PLACES.filter((entry) => entry.key !== "crib" && entry.key !== "garage")) {
      expect(place.href).toBe(`/place/${place.key}`);
      expect(findPlace(place.key), `no page for ${place.key}`).toBeDefined();
    }
  });

  it("sends every link to a tab that exists", () => {
    const tab = (href: string) => new URL(href, "http://x").searchParams.get("tab");
    expect(TURF_TABS).toContain(tab(HUB_LINKS.squad));
    expect(TURF_TABS).toContain(tab(HUB_LINKS.raids));
    expect(INVENTORY_TABS).toContain(tab(HUB_LINKS.garage));
    expect(HUB_LINKS.crib).toBe("/crib");
    expect(HUB_LINKS.garage.startsWith("/inventory")).toBe(true);
    expect(HUB_LINKS.corner).toBe("/cannon-corner");
    expect(HUB_LINKS.safeHouse).toBe("/safe-house");
    expect(HUB_LINKS.chopShop).toBe("/chop-shop");
  });
});

describe("room tabs", () => {
  it("lists Crib, Squad, Garage and Corner once each, in that order", () => {
    expect(HUB_TABS.map((tab) => tab.key)).toEqual(["crib", "squad", "garage", "corner"]);
    expect(HUB_TABS.map((tab) => tab.label)).toEqual(["Crib", "Squad", "Garage", "Corner"]);
    expect(new Set(HUB_TABS.map((tab) => tab.href)).size).toBe(HUB_TABS.length);
  });

  it("points every tab at a real screen and tab", () => {
    const tab = (href: string) => new URL(href, "http://x").searchParams.get("tab");
    for (const entry of HUB_TABS) {
      const url = new URL(entry.href, "http://x");
      if (url.pathname === "/turf") expect(TURF_TABS).toContain(tab(entry.href));
      else if (url.pathname === "/inventory") expect(INVENTORY_TABS).toContain(tab(entry.href));
      else expect(["/crib", "/cannon-corner"]).toContain(entry.href);
    }
  });

  it("lands each room tab on the view that shows that room", () => {
    expect(roomForTurfTab(pickTab(new URL(HUB_LINKS.squad, "http://x").searchParams.get("tab"), TURF_TABS, "income"))).toBe("squad");
    expect(roomForInventoryTab(pickTab(new URL(HUB_LINKS.garage, "http://x").searchParams.get("tab"), INVENTORY_TABS, "gear"))).toBe("garage");
  });

  it("marks only room views as a room, not Income, Gear or Items", () => {
    expect(roomForTurfTab("crew")).toBe("squad");
    expect(roomForTurfTab("income")).toBeNull();
    expect(roomForInventoryTab("whip")).toBe("garage");
    expect(roomForInventoryTab("gear")).toBeNull();
    expect(roomForInventoryTab("items")).toBeNull();
  });
});

describe("pickTab", () => {
  it("accepts a known tab and falls back for anything else", () => {
    expect(pickTab("crew", TURF_TABS, "income")).toBe("crew");
    expect(pickTab("crib", TURF_TABS, "income")).toBe("income");
    expect(pickTab("whip", INVENTORY_TABS, "gear")).toBe("whip");
    expect(pickTab("nope", TURF_TABS, "income")).toBe("income");
    expect(pickTab(undefined, TURF_TABS, "income")).toBe("income");
    expect(pickTab(["crib"], TURF_TABS, "income")).toBe("income");
    expect(pickTab("", INVENTORY_TABS, "gear")).toBe("gear");
    expect(pickTab("constructor", TURF_TABS, "income")).toBe("income");
  });
});

/** Width and height of a WebP file, or null when it is not a WebP at all. */
function webpSize(file: Buffer) {
  if (file.toString("latin1", 0, 4) !== "RIFF" || file.toString("latin1", 8, 12) !== "WEBP") return null;
  const kind = file.toString("latin1", 12, 16);
  if (kind === "VP8 ") return { width: file.readUInt16LE(26) & 0x3fff, height: file.readUInt16LE(28) & 0x3fff };
  if (kind === "VP8L") {
    const bits = file.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (kind === "VP8X") return { width: 1 + file.readUIntLE(24, 3), height: 1 + file.readUIntLE(27, 3) };
  return null;
}

describe("art files", () => {
  const folder = (path: string) => new URL(`../src/assets/${path}/`, import.meta.url);
  const webps = (path: string) => readdirSync(folder(path)).filter((name) => name.endsWith(".webp"));
  const sizeOf = (path: string, name: string) => webpSize(readFileSync(new URL(name, folder(path))));

  it("has the hub picture, the room pictures and a thumbnail for every grid place", () => {
    expect(webps("hub")).toEqual(expect.arrayContaining(["hub-plate.webp", "room-crib-1.webp", "room-garage.webp", "room-heat.webp"]));
    for (const place of GRID_PLACES) expect(webps("hub/thumbs"), `no thumbnail for ${place.key}`).toContain(`${place.key}.webp`);
  });

  it("only holds real WebP files, not JPEGs renamed to .webp", () => {
    for (const path of ["hub", "hub/thumbs", "locations", "characters"]) {
      for (const name of webps(path)) expect(sizeOf(path, name), `${path}/${name} is not a real WebP`).not.toBeNull();
    }
  });

  it("keeps the thumbnails small, since the hub loads all of them at once", () => {
    let total = 0;
    for (const name of webps("hub/thumbs")) {
      const bytes = readFileSync(new URL(name, folder("hub/thumbs"))).length;
      expect(bytes, name).toBeLessThan(150 * 1024);
      total += bytes;
    }
    expect(total).toBeLessThan(900 * 1024);
  });

  it("makes each place page's picture the size the catalog says", () => {
    const files: Record<string, [string, string]> = {
      hq: ["locations", "south-cannon-hq.webp"],
      eastside: ["locations", "eastside-locos-turf.webp"],
      airfield: ["locations", "private-airfield.webp"],
      lounge: ["locations", "raven-sky-lounge.webp"],
      chop: ["locations", "the-chop.webp"],
      armory: ["locations", "armory.webp"],
      gym: ["locations", "gym.webp"],
      heat: ["hub", "room-heat.webp"],
    };
    expect(Object.keys(files).sort()).toEqual([...PLACE_KEYS].sort());
    for (const key of PLACE_KEYS) {
      const [path, name] = files[key];
      expect(sizeOf(path, name), key).toEqual(PLACES[key].image);
    }
  });
});

describe("heatBand", () => {
  it("names each stretch of Heat", () => {
    expect([0, 29].map(heatBand)).toEqual(["Clear", "Clear"]);
    expect([30, 49].map(heatBand)).toEqual(["Watched", "Watched"]);
    expect([50, 69].map(heatBand)).toEqual(["Hot", "Hot"]);
    expect([70, 84].map(heatBand)).toEqual(["Critical", "Critical"]);
    expect([85, 100].map(heatBand)).toEqual(["Locked Target", "Locked Target"]);
  });
});

describe("placeLines", () => {
  const base = {
    crib: { title: "Back-room Apartment", line: "No security yet" },
    garage: { title: "Garage", line: "Riding: Old Bike" },
    chop: null,
    lastRestedAt: null,
    perHour: 0,
    skillPoints: 0,
    heat: 0,
    now: NOW as number | null,
  };

  it("has a line for every place on the grid", () => {
    const lines = placeLines(base);
    for (const place of GRID_PLACES) expect(lines[place.key].length, place.key).toBeGreaterThan(0);
  });

  it("leaves timers out until the browser's clock is known", () => {
    const lines = placeLines({ ...base, now: null, chop: { vehicle: "Old-School Sedan", completesAt: NOW + 5000 }, lastRestedAt: NOW });
    expect(lines.chop).toBe("Chop bay");
    expect(lines.crib).toBe("No security yet");
  });

  it("shows the crib's security with the Safe House rest status", () => {
    expect(placeLines(base).crib).toBe("No security yet · Rest ready");
    expect(placeLines({ ...base, lastRestedAt: NOW - 1000 }).crib).toMatch(/^No security yet · Rest in \d+:\d{2}$/);
  });

  it("shows the chop bay as open, running or ready to claim", () => {
    expect(placeLines(base).chop).toBe("Bay open");
    expect(placeLines({ ...base, chop: { vehicle: "Old-School Sedan", completesAt: NOW + 65_000 } }).chop).toBe("Old-School Sedan · 1:05");
    expect(placeLines({ ...base, chop: { vehicle: "Old-School Sedan", completesAt: NOW - 1 } }).chop).toBe("Old-School Sedan · Claim");
  });

  it("shows income, skill points, Heat and the ride you are driving", () => {
    expect(placeLines(base).lounge).toBe("Night business");
    expect(placeLines({ ...base, perHour: 1250 }).lounge).toBe("$1,250 / hr");
    expect(placeLines(base).gym).toBe("Train and skills");
    expect(placeLines({ ...base, skillPoints: 1 }).gym).toBe("1 skill point to spend");
    expect(placeLines({ ...base, skillPoints: 3 }).gym).toBe("3 skill points to spend");
    expect(placeLines({ ...base, heat: 68 }).heat).toBe("Heat 68%");
    expect(placeLines(base).garage).toBe("Riding: Old Bike");
  });
});

describe("place pages", () => {
  it("has a page for every place on the grid except the crib and garage", () => {
    const expected = GRID_PLACES.filter((place) => place.key !== "crib" && place.key !== "garage").map((place) => place.key).sort();
    expect([...PLACE_KEYS].sort()).toEqual(expected);
  });

  it("gives every page a title, a level and a short description", () => {
    for (const key of PLACE_KEYS) {
      const place = PLACES[key];
      expect(place.key).toBe(key);
      expect(place.title.length).toBeGreaterThan(0);
      expect(["Surface", "Level 1", "Level 2", "Level 3"]).toContain(place.where);
      expect(place.blurb.length).toBeGreaterThan(10);
      expect(place.image.width).toBeGreaterThan(0);
    }
  });

  it("sends every button to a real screen", () => {
    const real = ["/jobs", "/fight", "/turf", "/chop-shop", "/inventory?tab=gear", "/character"];
    for (const key of PLACE_KEYS) for (const action of PLACES[key].actions) expect(real).toContain(action.href);
  });

  it("keeps each place on the same level as its grid cell", () => {
    for (const spot of GRID_PLACES.filter((entry) => entry.key !== "crib" && entry.key !== "garage")) {
      expect(PLACES[spot.key as keyof typeof PLACES].where).toBe(GRID_ROW_LABELS[spot.row]);
    }
  });

  it("finds a page by key and returns nothing for anything else", () => {
    expect(findPlace("gym")?.title).toBe("The Gym");
    expect(findPlace("crib")).toBeUndefined();
    expect(findPlace("constructor")).toBeUndefined();
    expect(findPlace("")).toBeUndefined();
  });
});
