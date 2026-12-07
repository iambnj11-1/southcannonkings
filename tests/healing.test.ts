import { describe, expect, it } from "vitest";
import { HEALTH_ITEMS, clinicCost } from "@/server/catalog/health";
import { buyHealthItem, visitClinic } from "@/server/engine/healing";
import { createTestDb, insertCharacter, readCharacter } from "./support/test-db";

describe("clinic pricing", () => {
  it("costs more per missing point as you level, and nothing when healthy", () => {
    expect(clinicCost(0, 5)).toBe(0);
    expect(clinicCost(10, 1)).toBe(40);
    expect(clinicCost(10, 7)).toBe(100);
    expect(clinicCost(50, 7)).toBeGreaterThan(clinicCost(10, 7));
  });

  it("health items cost more for more health", () => {
    expect(HEALTH_ITEMS[1].healthRestore).toBeGreaterThan(HEALTH_ITEMS[0].healthRestore);
    expect(HEALTH_ITEMS[1].cost).toBeGreaterThan(HEALTH_ITEMS[0].cost);
  });
});

describe("health items", () => {
  it("restore health, charge once, and never pass the maximum", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 500, health: 90 });
    const result = await buyHealthItem("c1", "first_aid_kit");
    expect(result).toEqual({ ok: true, health: 100, cost: 140 });
    const after = readCharacter(sqlite);
    expect(after.health).toBe(100);
    expect(after.cash).toBe(360);
    expect(sqlite.prepare("SELECT COUNT(*) AS count FROM activity_logs WHERE category = 'recovery'").get()).toEqual({ count: 1 });
  });

  it("refuse when full, broke, unknown or dead, changing nothing", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 500, health: 100 });
    expect((await buyHealthItem("c1", "bandages")).ok).toBe(false);

    sqlite.prepare("UPDATE characters SET health = 50, cash = 10").run();
    expect((await buyHealthItem("c1", "bandages")).ok).toBe(false);
    expect((await buyHealthItem("c1", "nope")).ok).toBe(false);

    sqlite.prepare("UPDATE characters SET cash = 500, status = 'dead'").run();
    expect((await buyHealthItem("c1", "bandages")).ok).toBe(false);
    expect(readCharacter(sqlite)).toMatchObject({ cash: 500, health: 50 });
  });

  it("two clicks at once only buy once", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 500, health: 40 });
    const results = await Promise.all([buyHealthItem("c1", "bandages"), buyHealthItem("c1", "bandages")]);
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(readCharacter(sqlite)).toMatchObject({ cash: 440, health: 60 });
  });
});

describe("the clinic", () => {
  it("heals fully for the listed price", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 1000, health: 20, level: 5 });
    const result = await visitClinic("c1");
    expect(result).toEqual({ ok: true, health: 100, cost: clinicCost(80, 5) });
    expect(readCharacter(sqlite)).toMatchObject({ health: 100, cash: 1000 - clinicCost(80, 5) });
  });

  it("refuses when healthy, too poor, or dead", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 5, health: 20 });
    expect((await visitClinic("c1")).ok).toBe(false);
    sqlite.prepare("UPDATE characters SET cash = 9999, health = 100").run();
    expect((await visitClinic("c1")).ok).toBe(false);
    sqlite.prepare("UPDATE characters SET health = 0, status = 'dead'").run();
    expect((await visitClinic("c1")).ok).toBe(false);
  });
});
