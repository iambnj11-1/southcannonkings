import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { RAID_MIN_LEVEL, RAID_WINDOW_MS } from "@/server/catalog/raids";
import { PROPERTIES } from "@/server/catalog/properties";
import {
  HUB_IMAGE,
  HUB_LINKS,
  HUB_LOCKED,
  HUB_ROOMS,
  HUB_TABS,
  INVENTORY_TABS,
  TURF_TABS,
  pickTab,
  roomForInventoryTab,
  roomForTurfTab,
  type HubRect,
} from "@/server/catalog/hub";
import { SAFE_HOUSE_REST_COOLDOWN_MS } from "@/server/catalog/recovery";
import { chopBay, formatCountdown, hubDay, incomePerHour, nextObjective, raidClock, restStatus, roomStatus, withBayDone } from "@/server/engine/hub-math";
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

describe("hub layout", () => {
  const all: HubRect[] = [...HUB_ROOMS.map((room) => room.rect), ...HUB_LOCKED];

  it("keeps every room and locked area inside the picture", () => {
    for (const rect of all) {
      expect(rect.x).toBeGreaterThanOrEqual(0);
      expect(rect.y).toBeGreaterThanOrEqual(0);
      expect(rect.w).toBeGreaterThan(0);
      expect(rect.h).toBeGreaterThan(0);
      expect(rect.x + rect.w).toBeLessThanOrEqual(100.0001);
      expect(rect.y + rect.h).toBeLessThanOrEqual(100.0001);
    }
  });

  it("never lets two areas overlap, so every click lands on one thing", () => {
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) expect(overlaps(all[i], all[j])).toBe(false);
    }
  });

  it("has a lit crib and garage and gives each room a unique key", () => {
    expect(HUB_ROOMS.map((room) => room.key)).toEqual(["crib", "garage"]);
  });

  it("sends every link to a tab that exists", () => {
    const tab = (href: string) => new URL(href, "http://x").searchParams.get("tab");
    expect(TURF_TABS).toContain(tab(HUB_LINKS.crib));
    expect(TURF_TABS).toContain(tab(HUB_LINKS.squad));
    expect(TURF_TABS).toContain(tab(HUB_LINKS.raids));
    expect(INVENTORY_TABS).toContain(tab(HUB_LINKS.garage));
    expect(HUB_LINKS.crib.startsWith("/turf")).toBe(true);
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
      else expect(entry.href).toBe("/cannon-corner");
    }
  });

  it("lands each room tab on the view that shows that room", () => {
    expect(roomForTurfTab(pickTab(new URL(HUB_LINKS.crib, "http://x").searchParams.get("tab"), TURF_TABS, "income"))).toBe("crib");
    expect(roomForTurfTab(pickTab(new URL(HUB_LINKS.squad, "http://x").searchParams.get("tab"), TURF_TABS, "income"))).toBe("squad");
    expect(roomForInventoryTab(pickTab(new URL(HUB_LINKS.garage, "http://x").searchParams.get("tab"), INVENTORY_TABS, "gear"))).toBe("garage");
  });

  it("marks only room views as a room, not Income, Gear or Items", () => {
    expect(roomForTurfTab("crib")).toBe("crib");
    expect(roomForTurfTab("crew")).toBe("squad");
    expect(roomForTurfTab("income")).toBeNull();
    expect(roomForInventoryTab("whip")).toBe("garage");
    expect(roomForInventoryTab("gear")).toBeNull();
    expect(roomForInventoryTab("items")).toBeNull();
  });
});

describe("pickTab", () => {
  it("accepts a known tab and falls back for anything else", () => {
    expect(pickTab("crib", TURF_TABS, "income")).toBe("crib");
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

describe("hub art", () => {
  const dir = new URL("../src/assets/hub/", import.meta.url);
  const files = readdirSync(dir).filter((name) => name.endsWith(".webp"));

  it("has the hub picture and the two room pictures", () => {
    expect(files).toEqual(expect.arrayContaining(["hub-plate.webp", "room-crib-1.webp", "room-garage.webp"]));
  });

  it("only holds real WebP files, not JPEGs renamed to .webp", () => {
    for (const name of files) expect(webpSize(readFileSync(new URL(name, dir)))).not.toBeNull();
  });

  it("makes the hub picture the size the layout was measured on", () => {
    expect(webpSize(readFileSync(new URL("hub-plate.webp", dir)))).toEqual({ width: HUB_IMAGE.width, height: HUB_IMAGE.height });
  });
});
