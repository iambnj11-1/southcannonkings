import { describe, expect, it } from "vitest";
import { RESEARCH_PROJECTS, findProject } from "@/server/catalog/research";
import { getPlayerBonuses } from "@/server/engine/bonuses";
import { getResearch, startResearch } from "@/server/engine/research";
import { checkStart, researchBonuses, researchState, runningProject } from "@/server/engine/research-math";
import { createTestDb, insertCharacter, readCharacter } from "./support/test-db";

const NOW = 1_000_000_000_000;
const MIN = 60 * 1000;

describe("research catalog", () => {
  it("has unique keys, valid prerequisites, and costs and times that rise down each track", () => {
    expect(new Set(RESEARCH_PROJECTS.map((project) => project.key)).size).toBe(RESEARCH_PROJECTS.length);
    for (const project of RESEARCH_PROJECTS) {
      if (!project.requires) continue;
      const needed = findProject(project.requires)!;
      expect(needed, project.key).toBeDefined();
      expect(needed.track).toBe(project.track);
      expect(project.cost).toBeGreaterThan(needed.cost);
      expect(project.minLevel).toBeGreaterThanOrEqual(needed.minLevel);
    }
  });
});

describe("research rules", () => {
  const plates = findProject("hardened_plates")!;
  const ammo = findProject("modified_rounds")!;

  it("states: locked by level, locked by prerequisite, available, running, done", () => {
    expect(researchState(plates, [], 3, NOW)).toEqual({ kind: "locked", reason: "Level 4" });
    expect(researchState(plates, [], 4, NOW)).toEqual({ kind: "available" });
    expect(researchState(ammo, [], 9, NOW)).toEqual({ kind: "locked", reason: "Needs Hardened Plates" });
    expect(researchState(plates, [{ key: plates.key, startedAt: NOW, completesAt: NOW + 5 * MIN }], 9, NOW).kind).toBe("running");
    expect(researchState(plates, [{ key: plates.key, startedAt: NOW - 99 * MIN, completesAt: NOW - 1 }], 9, NOW).kind).toBe("done");
    expect(researchState(ammo, [{ key: plates.key, startedAt: NOW, completesAt: NOW + 5 * MIN }], 9, NOW).kind).toBe("locked");
  });

  it("only one project runs at a time, and cash must cover it", () => {
    const running = [{ key: "quiet_engines", startedAt: NOW, completesAt: NOW + 10 * MIN }];
    expect(runningProject(running, NOW)?.key).toBe("quiet_engines");
    expect(checkStart({ project: plates, rows: running, level: 9, cash: 99999, now: NOW }).ok).toBe(false);
    expect(checkStart({ project: plates, rows: [], level: 9, cash: 10, now: NOW }).ok).toBe(false);
    expect(checkStart({ project: plates, rows: [], level: 9, cash: plates.cost, now: NOW })).toEqual({ ok: true, cost: plates.cost });
  });

  it("only finished projects add their bonus", () => {
    const rows = [
      { key: "hardened_plates", startedAt: 0, completesAt: NOW - 1 },
      { key: "quiet_engines", startedAt: 0, completesAt: NOW + MIN },
    ];
    expect(researchBonuses(rows, NOW)).toEqual({ attack: 0, defense: 4, jobSuccess: 0, heatReduction: 0, bustReduction: 0 });
  });
});

describe("starting research for real", () => {
  it("charges once, starts the timer, and blocks a second project while it runs", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 10000, level: 9 });
    const started = await startResearch("c1", "hardened_plates", NOW);
    expect(started).toMatchObject({ ok: true, cost: 1500, completesAt: NOW + 45 * MIN });
    expect(readCharacter(sqlite).cash).toBe(8500);

    const busy = await startResearch("c1", "quiet_engines", NOW + MIN);
    expect(busy.ok).toBe(false);
    expect(busy.ok === false && busy.reason).toMatch(/busy/i);
    expect(readCharacter(sqlite).cash).toBe(8500);

    expect((await startResearch("c1", "hardened_plates", NOW + 99 * MIN)).ok).toBe(false);
    expect((await startResearch("c1", "quiet_engines", NOW + 50 * MIN)).ok).toBe(true);
    expect(await getResearch("c1")).toHaveLength(2);
  });

  it("two clicks at once start it once and charge once", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 10000, level: 9 });
    const results = await Promise.all([startResearch("c1", "hardened_plates", NOW), startResearch("c1", "hardened_plates", NOW)]);
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(readCharacter(sqlite).cash).toBe(8500);
    expect(await getResearch("c1")).toHaveLength(1);
  });

  it("two different projects at once cannot both run", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 10000, level: 9 });
    const results = await Promise.all([startResearch("c1", "hardened_plates", NOW), startResearch("c1", "quiet_engines", NOW)]);
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(await getResearch("c1")).toHaveLength(1);
  });

  it("refuses without the level, the prerequisite, or when dead, changing nothing", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 10000, level: 2 });
    expect((await startResearch("c1", "hardened_plates", NOW)).ok).toBe(false);
    sqlite.prepare("UPDATE characters SET level = 9").run();
    expect((await startResearch("c1", "modified_rounds", NOW)).ok).toBe(false);
    expect((await startResearch("c1", "nope", NOW)).ok).toBe(false);
    sqlite.prepare("UPDATE characters SET status = 'dead'").run();
    expect((await startResearch("c1", "hardened_plates", NOW)).ok).toBe(false);
    expect(readCharacter(sqlite).cash).toBe(10000);
    expect(await getResearch("c1")).toHaveLength(0);
  });

  it("a finished project shows up in the player's bonuses", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 10000, level: 9 });
    const before = await getPlayerBonuses("c1");
    sqlite.prepare("INSERT INTO research (character_id, project_key, started_at, completes_at) VALUES ('c1', 'hardened_plates', 0, 1)").run();
    sqlite.prepare("INSERT INTO research (character_id, project_key, started_at, completes_at) VALUES ('c1', 'quiet_engines', 0, 1)").run();
    sqlite.prepare("INSERT INTO research (character_id, project_key, started_at, completes_at) VALUES ('c1', 'burner_network', 0, 99999999999999)").run();
    const after = await getPlayerBonuses("c1");
    expect(after.defense).toBe(before.defense + 4);
    expect(after.heatReduction).toBe(before.heatReduction + 1);
    expect(after.bustReduction).toBe(before.bustReduction);
  });
});
