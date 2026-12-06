import { afterEach, describe, expect, it, vi } from "vitest";
import { FIGHT_ENERGY_COST, RIVALS } from "@/server/catalog/fights";
import { fightRival } from "@/server/engine/fights";
import { fighterPower, fightWinChance } from "@/server/engine/fight-math";
import { createTestDb, insertCharacter, readCharacter } from "./support/test-db";

/** Makes the next roll land on a chosen percent (0–99). */
function rollPercent(value: number) {
  vi.spyOn(crypto, "getRandomValues").mockImplementation(((array: Uint32Array) => {
    array[0] = value;
    return array;
  }) as typeof crypto.getRandomValues);
}

afterEach(() => vi.restoreAllMocks());

describe("fight math", () => {
  const none = { attack: 0, defense: 0, jobSuccess: 0 };

  it("doubles Strength, Endurance and Level, then adds gear", () => {
    expect(fighterPower({ strength: 5, endurance: 6, level: 5 }, none)).toBe(32);
    expect(fighterPower({ strength: 5, endurance: 6, level: 5 }, { attack: 8, defense: 8, jobSuccess: 0 })).toBe(48);
  });

  it("is 50% when evenly matched", () => {
    expect(fightWinChance(40, 40)).toBe(50);
  });

  it("moves two points per point of power and stays within 10–90", () => {
    expect(fightWinChance(42, 40)).toBe(54);
    expect(fightWinChance(0, 999)).toBe(10);
    expect(fightWinChance(999, 0)).toBe(90);
  });

  it("gives a Level 5 starter a fair fight against the Block Enforcer and a hard one against the Loco", () => {
    const power = fighterPower({ strength: 5, endurance: 6, level: 5 }, none);
    const enforcer = RIVALS.find((rival) => rival.key === "block_enforcer")!;
    const loco = RIVALS.find((rival) => rival.key === "eastside_loco")!;
    expect(fightWinChance(power, enforcer.power)).toBeGreaterThanOrEqual(40);
    expect(fightWinChance(power, loco.power)).toBeLessThanOrEqual(20);
  });

  it("pays more for harder rivals", () => {
    for (let i = 1; i < RIVALS.length; i++) {
      expect(RIVALS[i].payout).toBeGreaterThan(RIVALS[i - 1].payout);
      expect(RIVALS[i].power).toBeGreaterThan(RIVALS[i - 1].power);
    }
  });
});

describe("fightRival (real SQL)", () => {
  it("pays out and costs Energy and Health on a win", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 0, energy: 50, health: 100, last_synced_at: 0 });
    rollPercent(0);

    const result = await fightRival("c1", "corner_kid");

    expect(result).toMatchObject({ ok: true, won: true, payout: 100 });
    const row = readCharacter(sqlite);
    expect(row.cash).toBe(100);
    expect(row.energy).toBe(50 - FIGHT_ENERGY_COST);
    expect(row.health).toBe(95);
    expect(row.heat).toBe(2);
  });

  it("pays nothing and hurts more on a loss", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 0, energy: 50, health: 100 });
    rollPercent(99);

    const result = await fightRival("c1", "corner_kid");

    expect(result).toMatchObject({ ok: true, won: false, payout: 0 });
    const row = readCharacter(sqlite);
    expect(row.cash).toBe(0);
    expect(row.health).toBe(85);
  });

  it("refuses without enough Energy and changes nothing", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { energy: FIGHT_ENERGY_COST - 1 });

    expect((await fightRival("c1", "corner_kid")).ok).toBe(false);
    expect(readCharacter(sqlite).energy).toBe(FIGHT_ENERGY_COST - 1);
  });

  it("refuses when too hurt", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { health: 19 });

    expect((await fightRival("c1", "corner_kid")).ok).toBe(false);
  });

  it("refuses a rival above your level", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { level: 2 });

    expect((await fightRival("c1", "block_enforcer")).ok).toBe(false);
  });

  it("refuses from Jail", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { status: "jail", status_until: Date.now() + 60_000 });

    expect((await fightRival("c1", "corner_kid")).ok).toBe(false);
  });

  it("refuses an unknown rival", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite);

    expect((await fightRival("c1", "nobody")).ok).toBe(false);
  });

  it("levels up and grants a skill point when the win crosses the XP line", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { level: 1, xp: 110 });
    rollPercent(0);

    await fightRival("c1", "corner_kid");

    const row = readCharacter(sqlite);
    expect(row.level).toBe(2);
    expect(row.unspent_skill_points).toBe(1);
  });
});
