import { describe, expect, it } from "vitest";
import {
  HEAT_DECAY_MS,
  LOCKOUT_HEAT,
  actionBlock,
  bailCost,
  isRisky,
  jailSentenceMs,
  lockoutRemainingMs,
  projectHeat,
  takeHit,
} from "@/server/engine/danger";
import { applyHeatDecay } from "@/server/engine/heat-decay";
import { fightRival } from "@/server/engine/fights";
import { runStreetJob } from "@/server/engine/jobs";
import { stealCar } from "@/server/engine/garage";
import { getMemorial, postBail, startNewLife } from "@/server/engine/lifecycle";
import { recoverCharacter } from "@/server/engine/recovery";
import { getCharacter } from "@/server/db/characters";
import { createTestDb, insertCharacter, readCharacter } from "./support/test-db";

const NOW = 1_000_000_000_000;
const free = { status: "active", statusUntil: null, heat: 10, health: 100, now: NOW };

describe("actionBlock", () => {
  it("lets a healthy, cool, free player act", () => {
    expect(actionBlock(free)).toBeNull();
  });

  it("blocks the dead, the jailed, and a lockout, in that order", () => {
    expect(actionBlock({ ...free, status: "dead", heat: 100 })).toBe("You are dead.");
    expect(actionBlock({ ...free, status: "jail", statusUntil: NOW + 1000, heat: 100 })).toBe("You are in Jail.");
    expect(actionBlock({ ...free, heat: LOCKOUT_HEAT })).toMatch(/too hot/i);
    expect(actionBlock({ ...free, heat: LOCKOUT_HEAT - 1 })).toBeNull();
  });

  it("an expired jail sentence no longer blocks", () => {
    expect(actionBlock({ ...free, status: "jail", statusUntil: NOW - 1 })).toBeNull();
  });

  it("blocks an action that could kill you, and lets you through with one more point of health", () => {
    expect(actionBlock({ ...free, health: 15, maxDamage: 15 })).toMatch(/kill/i);
    expect(actionBlock({ ...free, health: 16, maxDamage: 15 })).toBeNull();
  });

  it("ignoreHeat skips only the Heat rule", () => {
    expect(actionBlock({ ...free, heat: 100, ignoreHeat: true })).toBeNull();
    expect(actionBlock({ ...free, status: "dead", ignoreHeat: true })).toBe("You are dead.");
  });

  it("warns between 70 and the lockout", () => {
    expect([69, 70, 84, 85].map(isRisky)).toEqual([false, true, true, false]);
  });
});

describe("Heat cooling off", () => {
  it("only starts the clock the first time, so nothing is retroactive", () => {
    expect(projectHeat(60, 0, NOW)).toEqual({ heat: 60, syncedAt: NOW });
  });

  it("drops one point per step and keeps the leftover time", () => {
    const result = projectHeat(60, NOW, NOW + 3.5 * HEAT_DECAY_MS);
    expect(result).toEqual({ heat: 57, syncedAt: NOW + 3 * HEAT_DECAY_MS });
  });

  it("never goes below zero", () => {
    expect(projectHeat(2, NOW, NOW + 50 * HEAT_DECAY_MS).heat).toBe(0);
  });

  it("tells you how long a lockout lasts", () => {
    expect(lockoutRemainingMs(84, NOW, NOW)).toBe(0);
    expect(lockoutRemainingMs(85, NOW, NOW)).toBe(HEAT_DECAY_MS);
    expect(lockoutRemainingMs(100, NOW, NOW)).toBe(16 * HEAT_DECAY_MS);
  });

  it("is saved when a character loads, and a stale write cannot overwrite a newer one", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { heat: 90, heat_synced_at: NOW });
    const row = readCharacter(sqlite) as Record<string, unknown>;
    const next = await applyHeatDecay(row, NOW + 5 * HEAT_DECAY_MS);
    expect(next.heat).toBe(85);
    expect(readCharacter(sqlite).heat).toBe(85);

    // A second copy of the old row loses: Heat has already moved.
    sqlite.prepare("UPDATE characters SET heat = 95").run();
    await applyHeatDecay(row, NOW + 5 * HEAT_DECAY_MS);
    expect(readCharacter(sqlite).heat).toBe(95);
  });
});

describe("jail sentences", () => {
  it("grow with Heat and earlier arrests, and are capped at 40 minutes", () => {
    const minutes = (heat: number, prior: number) => jailSentenceMs(heat, prior) / 60000;
    expect(minutes(0, 0)).toBe(5);
    expect(minutes(70, 0)).toBe(19);
    expect(minutes(100, 0)).toBe(25);
    expect(minutes(100, 3)).toBe(31);
    expect(minutes(100, 99)).toBe(35);
    expect(minutes(100, 5)).toBeLessThanOrEqual(40);
    expect(minutes(85, 0)).toBeGreaterThan(minutes(70, 0));
  });
});

describe("bail and hits", () => {
  it("bail scales with time left and level, with a floor", () => {
    expect(bailCost(0, 5)).toBe(0);
    expect(bailCost(1000, 1)).toBe(50);
    expect(bailCost(10 * 60 * 1000, 7)).toBe(450);
  });

  it("a hit that takes the last of your health kills", () => {
    expect(takeHit(30, 15)).toEqual({ health: 15, died: false });
    expect(takeHit(15, 15)).toEqual({ health: 0, died: true });
    expect(takeHit(5, 15)).toEqual({ health: 0, died: true });
  });
});

describe("lockout, jail and death through the real actions", () => {
  const ready = { energy: 100, cash: 1000, level: 5 };

  it("a street job, a fight and a theft all refuse at the lockout", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { ...ready, heat: 90 });
    for (const result of [await runStreetJob("c1", "courier"), await fightRival("c1", "corner_kid"), await stealCar("c1")]) {
      expect(result.ok).toBe(false);
      expect(result.ok === false && result.reason).toMatch(/too hot/i);
    }
    expect(readCharacter(sqlite).energy).toBe(100);
  });

  it("every action refuses when dead", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { ...ready, status: "dead", health: 0 });
    expect((await runStreetJob("c1", "courier")).ok).toBe(false);
    expect((await fightRival("c1", "corner_kid")).ok).toBe(false);
    expect((await stealCar("c1")).ok).toBe(false);
    expect((await recoverCharacter("c1", "safe-house")).ok).toBe(false);
  });

  it("resting does not let you out of Jail", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { ...ready, status: "jail", status_until: Date.now() + 600_000 });
    expect((await recoverCharacter("c1", "safe-house")).ok).toBe(true);
    const after = readCharacter(sqlite);
    expect(after.status).toBe("jail");
    expect(after.status_until).not.toBeNull();
  });

  it("bail frees you and charges once, even if clicked twice at once", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { ...ready, level: 1, status: "jail", status_until: Date.now() + 600_000 });
    const results = await Promise.all([postBail("c1"), postBail("c1")]);
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    const after = readCharacter(sqlite);
    expect(after.status).toBe("active");
    expect(after.status_until).toBeNull();
    expect(after.cash).toBeGreaterThan(0);
    expect(after.cash).toBeLessThan(1000);
    expect(sqlite.prepare("SELECT COUNT(*) AS count FROM activity_logs WHERE category = 'bail'").get()).toEqual({ count: 1 });
  });

  it("bail refuses without the cash, and when you are not in Jail", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { ...ready, cash: 1, status: "jail", status_until: Date.now() + 600_000 });
    const poor = await postBail("c1");
    expect(poor.ok).toBe(false);
    expect(readCharacter(sqlite).status).toBe("jail");

    sqlite.prepare("UPDATE characters SET status = 'active', status_until = NULL").run();
    expect((await postBail("c1")).ok).toBe(false);
  });

  it("a new life only starts after death, and the old character stays on the Memorial", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { ...ready });
    expect((await startNewLife("c1")).ok).toBe(false);

    sqlite.prepare("UPDATE characters SET status = 'dead', health = 0").run();
    sqlite
      .prepare("INSERT INTO memorial (id, character_id, kind, name, level, cause, died_at) VALUES ('death:c1', 'c1', 'player', 'Tester', 5, 'Killed.', 1)")
      .run();
    expect((await startNewLife("c1")).ok).toBe(true);
    expect(await getCharacter()).toBeNull();
    expect(await getMemorial("local-player")).toEqual([expect.objectContaining({ name: "Tester", kind: "player" })]);
  });
});
