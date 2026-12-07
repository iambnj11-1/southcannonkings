import { describe, expect, it } from "vitest";
import { OGS, OG_HEAL_COST_SHARE, findOg, healCost } from "@/server/catalog/ogs";
import { getCrew, healOg, hireOg } from "@/server/engine/crew";
import {
  checkHeal,
  checkHire,
  crewBonuses,
  isHealthy,
  raidChance,
  raidPower,
  totalDefense,
} from "@/server/engine/crib-math";
import { createTestDb, insertCharacter, readCharacter } from "./support/test-db";

const dre = findOg("lil_dre")!;
const ro = findOg("big_ro")!;
const NOW = 1_000_000;

describe("OG catalog", () => {
  it("has two lookouts and two muscle, each stronger and pricier than the last of its role", () => {
    for (const role of ["lookout", "muscle"] as const) {
      const ogs = OGS.filter((og) => og.role === role);
      expect(ogs).toHaveLength(2);
      expect(ogs[1].price).toBeGreaterThan(ogs[0].price);
      expect(ogs[1].power).toBeGreaterThan(ogs[0].power);
      expect(ogs[1].minLevel).toBeGreaterThan(ogs[0].minLevel);
    }
  });

  it("heals for 15% of the hire price", () => {
    expect(OG_HEAL_COST_SHARE).toBe(0.15);
    expect(healCost(dre)).toBe(90);
    expect(healCost(ro)).toBe(135);
  });
});

describe("raid risk math", () => {
  it("is 5% with no Heat, little cash and no lookouts", () => {
    expect(raidChance({ heat: 0, cashOnHand: 0, lookout: 0 })).toBe(5);
  });

  it("adds Heat ÷ 4 and cash ÷ 500", () => {
    expect(raidChance({ heat: 32, cashOnHand: 1776, lookout: 0 })).toBe(5 + 8 + 3);
  });

  it("lookouts lower it, but never below 0 or above 35", () => {
    expect(raidChance({ heat: 32, cashOnHand: 1776, lookout: 4 })).toBe(12);
    expect(raidChance({ heat: 0, cashOnHand: 0, lookout: 99 })).toBe(0);
    expect(raidChance({ heat: 100, cashOnHand: 100000, lookout: 0 })).toBe(35);
  });

  it("raid power rises with Level, Heat and cash", () => {
    expect(raidPower({ level: 5, heat: 32, cashOnHand: 1776 })).toBe(15 + 15 + 8 + 1);
    expect(raidPower({ level: 10, heat: 0, cashOnHand: 0 })).toBe(45);
  });

  it("defense is security plus muscle plus armor", () => {
    expect(totalDefense({ security: 0, muscle: 0, armor: 0 })).toBe(0);
    expect(totalDefense({ security: 2, muscle: 10, armor: 8 })).toBe(14 + 10 + 8);
  });
});

describe("crew math", () => {
  it("counts only healthy OGs", () => {
    const crew = [
      { key: "lil_dre", injuredUntil: null, rank: 1 },
      { key: "big_ro", injuredUntil: NOW + 1000, rank: 1 },
      { key: "mama_tee", injuredUntil: NOW - 1, rank: 1 },
    ];
    expect(crewBonuses(crew, NOW)).toEqual({ lookout: 4 + 8, muscle: 0 });
    expect(crewBonuses(crew, NOW + 2000)).toEqual({ lookout: 12, muscle: 10 });
  });

  it("treats an injury as over exactly when the time passes", () => {
    expect(isHealthy({ key: "a", injuredUntil: NOW, rank: 1 }, NOW)).toBe(true);
    expect(isHealthy({ key: "a", injuredUntil: NOW + 1, rank: 1 }, NOW)).toBe(false);
  });

  it("ignores an unknown OG key", () => {
    expect(crewBonuses([{ key: "ghost", injuredUntil: null, rank: 1 }], NOW)).toEqual({ lookout: 0, muscle: 0 });
  });

  it("checks hiring: unknown, duplicate, level, room, cash", () => {
    const ok = { og: dre, level: 3, cash: 600, crewCount: 0, slots: 1, alreadyHired: false };
    expect(checkHire(ok)).toEqual({ ok: true, cost: 600 });
    expect(checkHire({ ...ok, og: undefined }).ok).toBe(false);
    expect(checkHire({ ...ok, alreadyHired: true }).ok).toBe(false);
    expect(checkHire({ ...ok, level: 2 }).ok).toBe(false);
    expect(checkHire({ ...ok, crewCount: 1 }).ok).toBe(false);
    expect(checkHire({ ...ok, cash: 599 }).ok).toBe(false);
  });

  it("checks healing: must be hurt and affordable", () => {
    const hurt = { key: "lil_dre", injuredUntil: NOW + 5000, rank: 1 };
    expect(checkHeal({ og: dre, member: hurt, cash: 90, now: NOW })).toEqual({ ok: true, cost: 90 });
    expect(checkHeal({ og: dre, member: hurt, cash: 89, now: NOW }).ok).toBe(false);
    expect(checkHeal({ og: dre, member: { key: "lil_dre", injuredUntil: null, rank: 1 }, cash: 999, now: NOW }).ok).toBe(false);
    expect(checkHeal({ og: dre, member: undefined, cash: 999, now: NOW }).ok).toBe(false);
  });
});

describe("hiring (real SQL)", () => {
  it("hires an OG, charges once and logs it", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 1000, level: 3 });

    const result = await hireOg("c1", "lil_dre");

    expect(result).toMatchObject({ ok: true, name: "Lil' Dre", cost: 600 });
    expect(readCharacter(sqlite).cash).toBe(400);
    expect(await getCrew("c1")).toEqual([{ key: "lil_dre", injuredUntil: null, rank: 1 }]);
  });

  it("double click: only one hire and one charge", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 5000, level: 3 });

    const results = await Promise.all([hireOg("c1", "lil_dre"), hireOg("c1", "lil_dre")]);

    expect(results.filter((entry) => entry.ok)).toHaveLength(1);
    expect(readCharacter(sqlite).cash).toBe(4400);
    expect(await getCrew("c1")).toHaveLength(1);
  });

  it("two different OGs at once with one slot: one hire, one charge", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 5000, level: 4 });

    const results = await Promise.all([hireOg("c1", "lil_dre"), hireOg("c1", "big_ro")]);

    expect(results.filter((entry) => entry.ok)).toHaveLength(1);
    expect(await getCrew("c1")).toHaveLength(1);
    const spent = 5000 - Number(readCharacter(sqlite).cash);
    expect([600, 900]).toContain(spent);
  });

  it("respects the slot limit and charges nothing when full", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 5000, level: 4 });
    await hireOg("c1", "lil_dre");

    const result = await hireOg("c1", "big_ro");

    expect(result.ok).toBe(false);
    expect(readCharacter(sqlite).cash).toBe(4400);
  });

  it("levelling up opens a crew slot", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 5000, level: 4 });

    expect((await hireOg("c1", "lil_dre")).ok).toBe(true);
    const full = await hireOg("c1", "big_ro");
    expect(full.ok).toBe(false);
    expect(full.ok === false && full.reason).toMatch(/Level 5/);

    sqlite.prepare("UPDATE characters SET level = 5").run();
    expect((await hireOg("c1", "big_ro")).ok).toBe(true);
    expect(await getCrew("c1")).toHaveLength(2);
  });

  it("refuses below the level gate, without cash, or an unknown OG, changing nothing", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 100, level: 2 });
    expect((await hireOg("c1", "lil_dre")).ok).toBe(false);
    sqlite.prepare("UPDATE characters SET level = 3").run();
    expect((await hireOg("c1", "lil_dre")).ok).toBe(false);
    expect((await hireOg("c1", "ghost")).ok).toBe(false);
    expect(readCharacter(sqlite).cash).toBe(100);
    expect(await getCrew("c1")).toEqual([]);
  });

  it("cash dropping after the check never blocks a later hire", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 600, level: 3 });
    const first = hireOg("c1", "lil_dre");
    sqlite.prepare("UPDATE characters SET cash = 100").run(); // spent elsewhere before the batch runs
    await first;
    sqlite.prepare("UPDATE characters SET cash = 5000").run();

    expect((await hireOg("c1", "lil_dre")).ok || (await getCrew("c1")).length === 1).toBe(true);
    const row = readCharacter(sqlite);
    expect(Number(row.cash)).toBeGreaterThanOrEqual(0);
  });
});

describe("healing (real SQL)", () => {
  function injure(sqlite: ReturnType<typeof createTestDb>["sqlite"], key: string, until: number) {
    sqlite
      .prepare("INSERT INTO character_ogs (id, character_id, og_key, injured_until, hired_at) VALUES (?, 'c1', ?, ?, 1)")
      .run(`og-${key}`, key, until);
  }

  it("pays 15% to heal an injured OG right away", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 500 });
    injure(sqlite, "lil_dre", NOW + 60_000);

    const result = await healOg("c1", "lil_dre", NOW);

    expect(result).toMatchObject({ ok: true, cost: 90 });
    expect(readCharacter(sqlite).cash).toBe(410);
    expect(await getCrew("c1")).toEqual([{ key: "lil_dre", injuredUntil: null, rank: 1 }]);
  });

  it("double click: healed once, charged once", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 500 });
    injure(sqlite, "lil_dre", NOW + 60_000);

    const results = await Promise.all([healOg("c1", "lil_dre", NOW), healOg("c1", "lil_dre", NOW)]);

    expect(results.filter((entry) => entry.ok)).toHaveLength(1);
    expect(readCharacter(sqlite).cash).toBe(410);
  });

  it("refuses when healthy, when the injury already ended, or without cash", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 50 });
    injure(sqlite, "lil_dre", NOW + 60_000);
    expect((await healOg("c1", "lil_dre", NOW)).ok).toBe(false); // $90 needed
    sqlite.prepare("UPDATE characters SET cash = 500").run();
    expect((await healOg("c1", "lil_dre", NOW + 120_000)).ok).toBe(false); // already over
    expect((await healOg("c1", "big_ro", NOW)).ok).toBe(false); // not on the crew
    expect(readCharacter(sqlite).cash).toBe(500);
  });

  it("can heal the same OG again after a later injury", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 500 });
    injure(sqlite, "lil_dre", NOW + 60_000);
    expect((await healOg("c1", "lil_dre", NOW)).ok).toBe(true);

    sqlite.prepare("UPDATE character_ogs SET injured_until = ?").run(NOW + 999_000);

    expect((await healOg("c1", "lil_dre", NOW + 1000)).ok).toBe(true);
    expect(readCharacter(sqlite).cash).toBe(500 - 90 - 90);
  });
});

describe("crew migration", () => {
  it("only lets an OG be hired once per character", () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite);
    const insert = () =>
      sqlite
        .prepare("INSERT INTO character_ogs (id, character_id, og_key, injured_until, hired_at) VALUES (?, 'c1', 'lil_dre', NULL, 1)")
        .run(crypto.randomUUID());
    insert();
    expect(insert).toThrow();
  });
});
