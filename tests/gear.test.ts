import { describe, expect, it } from "vitest";
import { findGear, GEAR } from "@/server/catalog/gear";
import { buyGear, getGearTiers } from "@/server/engine/gear";
import { checkGearPurchase, gearBonuses } from "@/server/engine/gear-math";
import { createTestDb, insertCharacter, readCharacter } from "./support/test-db";

describe("gear catalog", () => {
  it("has three tiers per slot with rising price, level and bonus", () => {
    for (const slot of ["weapon", "armor", "vehicle"]) {
      const items = GEAR.filter((item) => item.slot === slot);
      expect(items.map((item) => item.tier)).toEqual([1, 2, 3]);
      for (let i = 1; i < items.length; i++) {
        expect(items[i].price).toBeGreaterThan(items[i - 1].price);
        expect(items[i].minLevel).toBeGreaterThanOrEqual(items[i - 1].minLevel);
        expect(items[i].bonus).toBeGreaterThan(items[i - 1].bonus);
      }
    }
  });

  it("uses whole-number prices and bonuses", () => {
    for (const item of GEAR) {
      expect(Number.isInteger(item.price)).toBe(true);
      expect(Number.isInteger(item.bonus)).toBe(true);
    }
  });
});

describe("gearBonuses", () => {
  it("is zero with nothing owned", () => {
    expect(gearBonuses({})).toEqual({ attack: 0, defense: 0, jobSuccess: 0 });
  });

  it("reads the bonus of each owned tier", () => {
    expect(gearBonuses({ weapon: 2, armor: 1, vehicle: 3 })).toEqual({ attack: 8, defense: 3, jobSuccess: 9 });
  });
});

describe("checkGearPurchase", () => {
  const tireIron = findGear("weapon", 1);
  const pistol = findGear("weapon", 2);

  it("allows an affordable, unlocked upgrade", () => {
    expect(checkGearPurchase({ item: tireIron, level: 1, cash: 450, currentTier: 0 })).toEqual({ ok: true });
  });

  it("refuses when cash is short", () => {
    expect(checkGearPurchase({ item: tireIron, level: 1, cash: 449, currentTier: 0 }).ok).toBe(false);
  });

  it("refuses below the level gate", () => {
    expect(checkGearPurchase({ item: pistol, level: 4, cash: 99999, currentTier: 0 }).ok).toBe(false);
  });

  it("refuses the same or a lower tier", () => {
    expect(checkGearPurchase({ item: tireIron, level: 9, cash: 99999, currentTier: 1 }).ok).toBe(false);
    expect(checkGearPurchase({ item: tireIron, level: 9, cash: 99999, currentTier: 2 }).ok).toBe(false);
  });

  it("refuses unknown gear", () => {
    expect(checkGearPurchase({ item: findGear("weapon", 9), level: 9, cash: 99999, currentTier: 0 }).ok).toBe(false);
  });
});

describe("buyGear (real SQL)", () => {
  it("charges the price and grants the item", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 1000 });

    const result = await buyGear("c1", "weapon", 1);

    expect(result.ok).toBe(true);
    expect(readCharacter(sqlite).cash).toBe(550);
    expect(await getGearTiers("c1")).toEqual({ weapon: 1 });
  });

  it("grants nothing and charges nothing when cash is short", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 100 });

    const result = await buyGear("c1", "weapon", 1);

    expect(result.ok).toBe(false);
    expect(readCharacter(sqlite).cash).toBe(100);
    expect(await getGearTiers("c1")).toEqual({});
  });

  it("cannot buy the same item twice, even back to back", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 5000 });

    const results = await Promise.all([buyGear("c1", "armor", 1), buyGear("c1", "armor", 1)]);

    expect(results.filter((entry) => entry.ok)).toHaveLength(1);
    expect(readCharacter(sqlite).cash).toBe(4550);
  });

  it("enforces the level gate", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 99999, level: 4 });

    expect((await buyGear("c1", "vehicle", 2)).ok).toBe(false);
    expect(readCharacter(sqlite).cash).toBe(99999);
  });

  it("replaces a lower tier with a higher one", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 5000, level: 5 });

    await buyGear("c1", "weapon", 1);
    await buyGear("c1", "weapon", 2);

    expect(await getGearTiers("c1")).toEqual({ weapon: 2 });
    expect(readCharacter(sqlite).cash).toBe(5000 - 450 - 1800);
  });

  it("never lets cash go negative", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 449 });

    await buyGear("c1", "weapon", 1);

    expect(Number(readCharacter(sqlite).cash)).toBeGreaterThanOrEqual(0);
  });
});
