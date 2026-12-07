import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { CRIB_LEVELS, SECURITY_LEVELS } from "@/server/catalog/crib";
import { createCharacter } from "@/server/db/characters";
import { deposit, getCrib, upgradeHome, upgradeSecurity, withdraw } from "@/server/engine/crib";
import {
  checkDeposit,
  checkHomeUpgrade,
  checkSecurityUpgrade,
  checkWithdraw,
  crewSlots,
  depositFee,
  garageSize,
  securityDefense,
} from "@/server/engine/crib-math";
import { getCars, stealCar } from "@/server/engine/garage";
import { createTestDb, insertCharacter, readCharacter } from "./support/test-db";

describe("crib catalog", () => {
  it("has rising price, level gate, garage and crew", () => {
    for (let i = 1; i < CRIB_LEVELS.length; i++) {
      expect(CRIB_LEVELS[i].price).toBeGreaterThan(CRIB_LEVELS[i - 1].price);
      expect(CRIB_LEVELS[i].minLevel).toBeGreaterThan(CRIB_LEVELS[i - 1].minLevel);
      expect(CRIB_LEVELS[i].garage).toBeGreaterThan(CRIB_LEVELS[i - 1].garage);
    }
  });

  it("has rising security price and Defense", () => {
    for (let i = 1; i < SECURITY_LEVELS.length; i++) {
      expect(SECURITY_LEVELS[i].price).toBeGreaterThan(SECURITY_LEVELS[i - 1].price);
      expect(SECURITY_LEVELS[i].defense).toBeGreaterThan(SECURITY_LEVELS[i - 1].defense);
    }
  });

  it("starts at 3 garage spots, no crew slot until Level 3, 0 Defense", () => {
    expect(garageSize(1)).toBe(3);
    expect(crewSlots(1)).toBe(0);
    expect([2, 3, 4, 5, 6, 7, 9, 10, 14, 15, 40].map(crewSlots)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
    expect(securityDefense(0)).toBe(0);
    expect(securityDefense(2)).toBe(14);
  });
});

describe("bank math", () => {
  it("keeps 5% of a deposit, rounded up, at least $1", () => {
    expect(depositFee(1000)).toBe(50);
    expect(depositFee(101)).toBe(6);
    expect(depositFee(2)).toBe(1);
  });

  it("checks deposits: whole dollars, enough cash, more than the fee", () => {
    expect(checkDeposit({ amount: 1000, cash: 1000 })).toMatchObject({ ok: true, fee: 50, credited: 950 });
    expect(checkDeposit({ amount: 1001, cash: 1000 }).ok).toBe(false);
    expect(checkDeposit({ amount: 1.5, cash: 1000 }).ok).toBe(false);
    expect(checkDeposit({ amount: -5, cash: 1000 }).ok).toBe(false);
    expect(checkDeposit({ amount: "10", cash: 1000 }).ok).toBe(false);
    expect(checkDeposit({ amount: 1, cash: 1000 }).ok).toBe(false);
  });

  it("checks withdrawals against the bank", () => {
    expect(checkWithdraw({ amount: 500, bank: 500 })).toMatchObject({ ok: true, credited: 500 });
    expect(checkWithdraw({ amount: 501, bank: 500 }).ok).toBe(false);
  });

  it("checks upgrades: level gate, cash, order, max", () => {
    expect(checkHomeUpgrade({ crib: { level: 1, security: 0 }, level: 5, cash: 99999 }).ok).toBe(false);
    expect(checkHomeUpgrade({ crib: { level: 1, security: 0 }, level: 6, cash: 3999 }).ok).toBe(false);
    expect(checkHomeUpgrade({ crib: { level: 1, security: 0 }, level: 6, cash: 4000 })).toMatchObject({ ok: true, toLevel: 2, cost: 4000 });
    expect(checkHomeUpgrade({ crib: { level: 3, security: 0 }, level: 99, cash: 99999 }).ok).toBe(false);
    expect(checkSecurityUpgrade({ crib: { level: 1, security: 0 }, level: 1, cash: 300 })).toMatchObject({ ok: true, toLevel: 1 });
    expect(checkSecurityUpgrade({ crib: { level: 1, security: 3 }, level: 99, cash: 99999 }).ok).toBe(false);
  });
});

describe("bank (real SQL)", () => {
  it("moves cash to the bank minus the fee", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 1000 });

    const result = await deposit("c1", 1000);

    expect(result).toMatchObject({ ok: true, fee: 50, credited: 950 });
    expect(readCharacter(sqlite)).toMatchObject({ cash: 0, bank_cash: 950 });
  });

  it("withdraws for free", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 0, bank_cash: 700 });

    expect((await withdraw("c1", 700)).ok).toBe(true);
    expect(readCharacter(sqlite)).toMatchObject({ cash: 700, bank_cash: 0 });
  });

  it("refuses more than you have and changes nothing", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 100, bank_cash: 100 });

    expect((await deposit("c1", 101)).ok).toBe(false);
    expect((await withdraw("c1", 101)).ok).toBe(false);
    expect(readCharacter(sqlite)).toMatchObject({ cash: 100, bank_cash: 100 });
  });

  it("two deposits for the whole pile cannot both go through", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 1000 });

    const results = await Promise.all([deposit("c1", 1000), deposit("c1", 1000)]);

    expect(results.filter((entry) => entry.ok)).toHaveLength(1);
    expect(readCharacter(sqlite)).toMatchObject({ cash: 0, bank_cash: 950 });
  });

  it("never loses money: cash plus bank only drops by the fee", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 1234 });
    await deposit("c1", 600);
    await withdraw("c1", 100);
    const row = readCharacter(sqlite);
    expect(Number(row.cash) + Number(row.bank_cash)).toBe(1234 - depositFee(600));
  });
});

describe("crib upgrades (real SQL)", () => {
  it("reads a level 1 home with no security when there is no row", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite);
    expect(await getCrib("c1")).toEqual({ level: 1, security: 0 });
  });

  it("buys Locks, creating the crib row if needed, and charges once", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 1000 });

    const results = await Promise.all([upgradeSecurity("c1"), upgradeSecurity("c1")]);

    expect(results.filter((entry) => entry.ok)).toHaveLength(1);
    expect(readCharacter(sqlite).cash).toBe(700);
    expect(await getCrib("c1")).toEqual({ level: 1, security: 1 });
  });

  it("buys security in order, one level at a time", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 5000, level: 8 });

    for (let i = 0; i < 3; i++) expect((await upgradeSecurity("c1")).ok).toBe(true);
    expect((await upgradeSecurity("c1")).ok).toBe(false);

    expect(await getCrib("c1")).toMatchObject({ security: 3 });
    expect(readCharacter(sqlite).cash).toBe(5000 - 300 - 900 - 2500);
  });

  it("respects the level gate and cash, changing nothing", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 99999, level: 5 });
    expect((await upgradeHome("c1")).ok).toBe(false);
    expect(readCharacter(sqlite).cash).toBe(99999);

    sqlite.prepare("UPDATE characters SET cash = 3999, level = 6").run();
    expect((await upgradeHome("c1")).ok).toBe(false);
    expect(readCharacter(sqlite).cash).toBe(3999);
  });

  it("moving up a home grows the garage", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 10000, level: 6, energy: 100, dexterity: 30, street_smarts: 30 });
    for (let i = 0; i < 3; i++) {
      sqlite
        .prepare("INSERT INTO character_cars (id, character_id, model_key, condition, is_active, acquired_at) VALUES (?, 'c1', 'old_school_delta_88', 80, ?, ?)")
        .run(`k${i}`, i === 0 ? 1 : 0, i + 1);
    }
    expect((await stealCar("c1")).ok).toBe(false); // full at 3

    expect((await upgradeHome("c1")).ok).toBe(true);

    expect(garageSize((await getCrib("c1")).level)).toBe(4);
    // Pin the rolls so the steal succeeds: first roll passes the odds, the rest pick a car and condition.
    vi.spyOn(crypto, "getRandomValues").mockImplementation(((array: Uint32Array) => {
      array[0] = 0;
      return array;
    }) as typeof crypto.getRandomValues);
    expect((await stealCar("c1")).ok).toBe(true);
    expect(await getCars("c1")).toHaveLength(4);
    vi.restoreAllMocks();
  });
});

describe("crib creation and migration", () => {
  it("a new character gets a crib row", async () => {
    const { sqlite } = createTestDb();
    const result = await createCharacter({
      name: "Tester",
      archetype: "mechanic",
      avatarConfig: { skinTone: "deep", hairstyle: "fade", facialHair: "clean", outfit: "black-tee" },
      attributes: { strength: 5, dexterity: 5, endurance: 5, intelligence: 5, charisma: 5, streetSmarts: 5 },
    });
    expect(result.ok).toBe(true);
    const row = sqlite.prepare("SELECT level, security FROM cribs WHERE character_id = ?").get(String(result.character!.id));
    expect(row).toEqual({ level: 1, security: 0 });
  });

  it("the migration gives existing players a crib", () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { id: "a", user_id: "u-a", name: "Player a" });
    insertCharacter(sqlite, { id: "b", user_id: "u-b", name: "Player b" });
    const sql = readFileSync("migrations/0007_crib.sql", "utf8");
    sqlite.exec("DELETE FROM cribs");
    sqlite.exec(sql.slice(sql.indexOf("INSERT INTO cribs")));

    expect(sqlite.prepare("SELECT character_id, level, security FROM cribs ORDER BY character_id").all()).toEqual([
      { character_id: "a", level: 1, security: 0 },
      { character_id: "b", level: 1, security: 0 },
    ]);
  });
});
