import { describe, expect, it } from "vitest";
import { ENERGY_REGEN_INTERVAL_MS as TICK } from "@/server/catalog/energy";
import { applyEnergyRegen } from "@/server/engine/energy";
import { projectEnergy } from "@/server/engine/energy-math";
import { createTestDb, insertCharacter, readCharacter } from "./support/test-db";

describe("projectEnergy", () => {
  it("adds one point per full interval", () => {
    expect(projectEnergy(10, 100, 1000, 1000 + TICK * 3).energy).toBe(13);
  });

  it("keeps the leftover time toward the next point", () => {
    const state = projectEnergy(10, 100, 1000, 1000 + TICK * 2 + 60_000);
    expect(state.energy).toBe(12);
    expect(state.syncedAt).toBe(1000 + TICK * 2);
    expect(state.nextTickAt).toBe(1000 + TICK * 3);
  });

  it("gives nothing before the first interval passes", () => {
    expect(projectEnergy(10, 100, 1000, 1000 + TICK - 1).energy).toBe(10);
  });

  it("stops at the maximum and clears the countdown", () => {
    const state = projectEnergy(95, 100, 0 + 1, 1 + TICK * 50);
    expect(state.energy).toBe(100);
    expect(state.nextTickAt).toBeNull();
  });

  it("restarts the clock when the bar is full, so spending grants no backlog", () => {
    const now = 10 * TICK;
    const full = projectEnergy(100, 100, 1, now);
    expect(full.syncedAt).toBe(now);
    expect(projectEnergy(90, 100, full.syncedAt, now + 1000).energy).toBe(90);
  });

  it("starts the clock without a free gift when it was never set", () => {
    const state = projectEnergy(10, 100, 0, 5 * TICK);
    expect(state.energy).toBe(10);
    expect(state.nextTickAt).toBe(6 * TICK);
  });

  it("ignores a sync time in the future", () => {
    expect(projectEnergy(10, 100, 99_999_999, 1000).energy).toBe(10);
  });
});

describe("applyEnergyRegen", () => {
  it("saves regenerated Energy", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { energy: 10, energy_synced_at: 1000 });
    const row = readCharacter(sqlite);

    const result = await applyEnergyRegen(row, 1000 + TICK * 4);

    expect(result.energy).toBe(14);
    expect(readCharacter(sqlite).energy).toBe(14);
  });

  it("does not overwrite Energy that was spent in the meantime", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { energy: 10, energy_synced_at: 1000 });
    const stale = readCharacter(sqlite);
    sqlite.prepare("UPDATE characters SET energy = 2 WHERE id = 'c1'").run();

    await applyEnergyRegen(stale, 1000 + TICK * 4);

    expect(readCharacter(sqlite).energy).toBe(2);
  });
});
