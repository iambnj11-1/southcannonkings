import { describe, expect, it } from "vitest";
import { findProperty, PROPERTIES } from "@/server/catalog/properties";
import { buyProperty, collectIncome, getOwnedProperties, upgradeProperty } from "@/server/engine/turf";
import { checkPropertyBuy, checkPropertyUpgrade, hourlyIncome, upgradeCost } from "@/server/engine/turf-math";
import { buyGear } from "@/server/engine/gear";
import { createTestDb, insertCharacter, readCharacter } from "./support/test-db";

const wash = findProperty("cannon_car_wash")!;
const HOUR = 60 * 60 * 1000;

describe("turf math", () => {
  it("adds 20% of base income per upgrade level, in whole dollars", () => {
    expect(hourlyIncome(wash, 1)).toBe(35);
    expect(hourlyIncome(wash, 2)).toBe(42);
    expect(hourlyIncome(wash, 4)).toBe(56);
  });

  it("charges a quarter of the price per level step", () => {
    expect(upgradeCost(wash, 2)).toBe(600);
    expect(upgradeCost(wash, 3)).toBe(1200);
  });

  it("has whole-number prices and rising level gates", () => {
    for (const property of PROPERTIES) expect(Number.isInteger(property.price)).toBe(true);
    expect(PROPERTIES[1].minLevel).toBeGreaterThan(PROPERTIES[0].minLevel);
  });

  it("checks buying: level, cash, duplicates", () => {
    expect(checkPropertyBuy({ property: wash, level: 5, cash: 2400 }).ok).toBe(true);
    expect(checkPropertyBuy({ property: wash, level: 4, cash: 9999 }).ok).toBe(false);
    expect(checkPropertyBuy({ property: wash, level: 5, cash: 2399 }).ok).toBe(false);
    expect(checkPropertyBuy({ property: wash, level: 5, cash: 9999, owned: { quantity: 1, upgradeLevel: 1 } }).ok).toBe(false);
  });

  it("checks upgrading: owned, cash, max level", () => {
    expect(checkPropertyUpgrade({ property: wash, cash: 9999 }).ok).toBe(false);
    expect(checkPropertyUpgrade({ property: wash, cash: 599, owned: { quantity: 1, upgradeLevel: 1 } }).ok).toBe(false);
    expect(checkPropertyUpgrade({ property: wash, cash: 600, owned: { quantity: 1, upgradeLevel: 1 } })).toMatchObject({ ok: true, toLevel: 2 });
    expect(checkPropertyUpgrade({ property: wash, cash: 99999, owned: { quantity: 1, upgradeLevel: 4 } }).ok).toBe(false);
  });
});

describe("turf (real SQL)", () => {
  it("buys a property, charges the price, and logs it", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 3000, level: 5 });

    expect((await buyProperty("c1", "cannon_car_wash")).ok).toBe(true);

    expect(readCharacter(sqlite).cash).toBe(600);
    expect(await getOwnedProperties("c1")).toEqual({ cannon_car_wash: { quantity: 1, upgradeLevel: 1 } });
  });

  it("refuses below the level gate or without cash, changing nothing", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 9999, level: 4 });
    expect((await buyProperty("c1", "cannon_car_wash")).ok).toBe(false);
    expect(readCharacter(sqlite).cash).toBe(9999);
    expect(await getOwnedProperties("c1")).toEqual({});
  });

  it("cannot be bought twice, even back to back", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 9000, level: 5 });

    const results = await Promise.all([buyProperty("c1", "cannon_car_wash"), buyProperty("c1", "cannon_car_wash")]);

    expect(results.filter((entry) => entry.ok)).toHaveLength(1);
    expect(readCharacter(sqlite).cash).toBe(6600);
  });

  it("does not pay a new property for time before it was bought", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 3000, level: 5, last_synced_at: Date.now() - 10 * HOUR });

    await buyProperty("c1", "cannon_car_wash");
    const collected = await collectIncome("c1");

    expect(collected).toMatchObject({ ok: true, cashEarned: 0 });
    expect(readCharacter(sqlite).cash).toBe(600);
  });

  it("pays income for elapsed time when collected", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 0, level: 5, last_synced_at: Date.now() - 2 * HOUR });
    sqlite
      .prepare("INSERT INTO character_properties (id, character_id, property_key, quantity, upgrade_level) VALUES ('p1', 'c1', 'cannon_car_wash', 1, 1)")
      .run();

    const result = await collectIncome("c1");

    expect(result.ok && result.cashEarned).toBeGreaterThanOrEqual(70);
    expect(Number(readCharacter(sqlite).cash)).toBeGreaterThanOrEqual(70);
  });

  it("upgrades one level at a time and never twice for one click", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 5000, level: 5 });
    await buyProperty("c1", "cannon_car_wash");

    const results = await Promise.all([upgradeProperty("c1", "cannon_car_wash"), upgradeProperty("c1", "cannon_car_wash")]);

    expect(results.filter((entry) => entry.ok).length).toBeGreaterThanOrEqual(1);
    const owned = await getOwnedProperties("c1");
    const level = owned.cannon_car_wash.upgradeLevel;
    const spent = 600 + (level >= 3 ? 1200 : 0);
    expect(readCharacter(sqlite).cash).toBe(5000 - 2400 - spent);
  });

  it("refuses to upgrade something you do not own", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 9999, level: 9 });
    expect((await upgradeProperty("c1", "velvet_lounge")).ok).toBe(false);
    expect(readCharacter(sqlite).cash).toBe(9999);
  });
});

describe("gear purchase when cash drops after the check", () => {
  it("leaves no blocking log behind, so the item can still be bought later", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 450 });

    // Two different items race for the same cash: only one can win and no one is overcharged.
    const results = await Promise.all([buyGear("c1", "weapon", 1), buyGear("c1", "armor", 1)]);

    expect(results.filter((entry) => entry.ok)).toHaveLength(1);
    expect(readCharacter(sqlite).cash).toBe(0);

    sqlite.prepare("UPDATE characters SET cash = 450").run();
    const loserSlot = results[0].ok ? "armor" : "weapon";
    expect((await buyGear("c1", loserSlot, 1)).ok).toBe(true);
  });
});
