import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { HubRect } from "@/server/catalog/hub";
import { CRIB_HOTSPOTS, CRIB_IMAGE, CRIB_PANEL_TITLES, GARAGE_HOTSPOTS, GARAGE_IMAGE, pinOf, type CribPanelKey } from "@/server/catalog/rooms";
import {
  buildRiskSummary,
  crewBonuses,
  crewSlots,
  raidChance,
  raidPower,
  totalDefense,
  type CrewMember,
} from "@/server/engine/crib-math";

const overlaps = (a: HubRect, b: HubRect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe("crib hotspots", () => {
  const rects = CRIB_HOTSPOTS.flatMap((spot) => spot.rects.map((rect) => ({ key: spot.key, rect })));

  it("has the seven objects, each with a unique key and a label", () => {
    expect(CRIB_HOTSPOTS.map((spot) => spot.key)).toEqual(["table", "windows", "couch", "radio", "map", "door-right", "door-left"]);
    expect(new Set(CRIB_HOTSPOTS.map((spot) => spot.key)).size).toBe(CRIB_HOTSPOTS.length);
    for (const spot of CRIB_HOTSPOTS) expect(spot.label.length).toBeGreaterThan(0);
  });

  it("keeps every clickable area inside the picture", () => {
    for (const { rect } of rects) {
      expect(rect.x).toBeGreaterThanOrEqual(0);
      expect(rect.y).toBeGreaterThanOrEqual(0);
      expect(rect.w).toBeGreaterThan(0);
      expect(rect.h).toBeGreaterThan(0);
      expect(rect.x + rect.w).toBeLessThanOrEqual(100.0001);
      expect(rect.y + rect.h).toBeLessThanOrEqual(100.0001);
    }
  });

  it("never lets two areas overlap, so every click lands on exactly one object", () => {
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        expect(overlaps(rects[i].rect, rects[j].rect), `${rects[i].key} overlaps ${rects[j].key}`).toBe(false);
      }
    }
  });

  it("opens a known panel or goes to a real screen", () => {
    const panels = Object.keys(CRIB_PANEL_TITLES);
    for (const spot of CRIB_HOTSPOTS) {
      if (spot.action.kind === "panel") expect(panels).toContain(spot.action.panel);
      else expect(["/turf", "/city"]).toContain(spot.action.href);
    }
  });

  it("gives every panel exactly one object that opens it", () => {
    const opened = CRIB_HOTSPOTS.flatMap((spot) => (spot.action.kind === "panel" ? [spot.action.panel] : []));
    expect([...opened].sort()).toEqual((Object.keys(CRIB_PANEL_TITLES) as CribPanelKey[]).sort());
  });

  it("matches what each object is: table is the bank, windows are security, couch is rest", () => {
    const panelOf = (key: string) => {
      const action = CRIB_HOTSPOTS.find((spot) => spot.key === key)!.action;
      return action.kind === "panel" ? action.panel : action.href;
    };
    expect(panelOf("table")).toBe("bank");
    expect(panelOf("windows")).toBe("security");
    expect(panelOf("couch")).toBe("rest");
    expect(panelOf("radio")).toBe("raids");
    expect(panelOf("door-right")).toBe("home");
    expect(panelOf("map")).toBe("/turf");
    expect(panelOf("door-left")).toBe("/city");
  });

  it("puts every pin inside the picture", () => {
    for (const spot of CRIB_HOTSPOTS) {
      const pin = pinOf(spot);
      expect(pin.x).toBeGreaterThan(0);
      expect(pin.x).toBeLessThan(100);
      expect(pin.y).toBeGreaterThan(0);
      expect(pin.y).toBeLessThan(100);
    }
  });
});

describe("buildRiskSummary", () => {
  const crew = (...entries: [string, number | null][]): CrewMember[] => entries.map(([key, injuredUntil]) => ({ key, injuredUntil, rank: 1 }));
  const NOW = 1_000_000;

  it("matches the raid formulas piece by piece", () => {
    const members = crew(["lil_dre", null], ["big_ro", null]);
    const { lookout, muscle } = crewBonuses(members, NOW);
    const risk = buildRiskSummary({ level: 6, heat: 40, cash: 2500, crib: { level: 2, security: 2 }, crew: members, armor: 8, now: NOW });

    expect(risk).toEqual({
      defense: totalDefense({ security: 2, muscle, armor: 8 }),
      power: raidPower({ level: 6, heat: 40, cashOnHand: 2500 }),
      chance: raidChance({ heat: 40, cashOnHand: 2500, lookout }),
      lookout,
      muscle,
      slots: crewSlots(2),
    });
  });

  it("ignores injured crew", () => {
    const hurt = crew(["lil_dre", NOW + 5000], ["big_ro", NOW + 5000]);
    const risk = buildRiskSummary({ level: 1, heat: 0, cash: 0, crib: { level: 1, security: 0 }, crew: hurt, armor: 0, now: NOW });
    expect(risk.lookout).toBe(0);
    expect(risk.muscle).toBe(0);
  });

  it("never reports a negative chance or defense", () => {
    const risk = buildRiskSummary({ level: 1, heat: 0, cash: 0, crib: { level: 1, security: 0 }, crew: [], armor: 0, now: NOW });
    expect(risk.chance).toBeGreaterThanOrEqual(0);
    expect(risk.defense).toBeGreaterThanOrEqual(0);
    expect(risk.slots).toBeGreaterThan(0);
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

describe("crib art", () => {
  it("is cropped to the size the object positions were measured on", () => {
    const file = readFileSync(new URL("../src/assets/hub/room-crib-1.webp", import.meta.url));
    expect(webpSize(file)).toEqual({ width: CRIB_IMAGE.width, height: CRIB_IMAGE.height });
  });
});

describe("garage hotspots", () => {
  const rects = GARAGE_HOTSPOTS.flatMap((spot) => spot.rects.map((rect) => ({ key: spot.key, rect })));

  it("has the bike, workbench, shelves and doorway", () => {
    expect(GARAGE_HOTSPOTS.map((spot) => spot.key)).toEqual(["bike", "workbench", "shelves", "door"]);
    expect(new Set(GARAGE_HOTSPOTS.map((spot) => spot.key)).size).toBe(GARAGE_HOTSPOTS.length);
  });

  it("keeps every clickable area inside the picture without overlap", () => {
    for (const { rect } of rects) {
      expect(rect.x).toBeGreaterThanOrEqual(0);
      expect(rect.y).toBeGreaterThanOrEqual(0);
      expect(rect.x + rect.w).toBeLessThanOrEqual(100.0001);
      expect(rect.y + rect.h).toBeLessThanOrEqual(100.0001);
    }
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) expect(overlaps(rects[i].rect, rects[j].rect), `${rects[i].key} overlaps ${rects[j].key}`).toBe(false);
    }
  });

  it("opens the personal garage on the bike and goes to the other screens from the rest", () => {
    const action = (key: string) => GARAGE_HOTSPOTS.find((spot) => spot.key === key)!.action;
    expect(action("bike")).toEqual({ kind: "panel", panel: "personal" });
    expect(action("workbench")).toEqual({ kind: "link", href: "/chop-shop" });
    expect(action("shelves")).toEqual({ kind: "link", href: "/crib/loadout" });
    expect(action("door")).toEqual({ kind: "link", href: "/city" });
  });

  it("puts every pin inside the picture", () => {
    for (const spot of GARAGE_HOTSPOTS) {
      const pin = pinOf(spot);
      expect(pin.x).toBeGreaterThan(0);
      expect(pin.x).toBeLessThan(100);
      expect(pin.y).toBeGreaterThan(0);
      expect(pin.y).toBeLessThan(100);
    }
  });

  it("matches the cropped garage picture", () => {
    const file = readFileSync(new URL("../src/assets/hub/room-garage.webp", import.meta.url));
    expect(webpSize(file)).toEqual({ width: GARAGE_IMAGE.width, height: GARAGE_IMAGE.height });
  });
});

describe("splash pictures", () => {
  it("has the gang splash as a real WebP with the watermarks cropped off (wide and short)", () => {
    const file = readFileSync(new URL("../src/assets/hub/splash-gang.webp", import.meta.url));
    const size = webpSize(file);
    expect(size).not.toBeNull();
    // The original was 2000x1129. 90 pixels came off the top and 95 off the bottom to remove the badge and logo.
    expect(size).toEqual({ width: 2000, height: 944 });
  });

  it("uses a character picture that is a real WebP", () => {
    const file = readFileSync(new URL("../src/assets/characters/marcus-king.webp", import.meta.url));
    expect(webpSize(file)).not.toBeNull();
  });
});
