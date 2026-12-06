import { describe, expect, it } from "vitest";
import { getChopSummary } from "@/server/engine/chop-status";
import { createTestDb, insertCharacter } from "./support/test-db";

type Sqlite = ReturnType<typeof createTestDb>["sqlite"];

const addShop = (sqlite: Sqlite, security: number) =>
  sqlite.prepare("INSERT INTO chop_shops (character_id, security_level) VALUES ('c1', ?)").run(security);

const addJob = (sqlite: Sqlite, id: string, vehicle: string, status: string, startedAt: number, completesAt: number) =>
  sqlite
    .prepare("INSERT INTO chop_jobs (id, character_id, vehicle_key, status, started_at, completes_at, estimated_payout, risk_snapshot) VALUES (?, 'c1', ?, ?, ?, ?, 100, 10)")
    .run(id, vehicle, status, startedAt, completesAt);

describe("getChopSummary", () => {
  it("is an open bay at Security 1 when there is no shop and no job", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite);

    expect(await getChopSummary("c1")).toEqual({ active: null, securityLevel: 1 });
  });

  it("reports the shop's Security level", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite);
    addShop(sqlite, 3);

    expect((await getChopSummary("c1")).securityLevel).toBe(3);
  });

  it("reports the teardown in progress with the vehicle's name", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite);
    addShop(sqlite, 1);
    addJob(sqlite, "j1", "old_school_sedan", "in_progress", 1000, 9000);

    expect((await getChopSummary("c1")).active).toEqual({ vehicle: "Old-School Sedan", completesAt: 9000 });
  });

  it("ignores claimed jobs and picks the newest one in progress", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite);
    addShop(sqlite, 1);
    addJob(sqlite, "old", "old_school_sedan", "claimed", 100, 200);
    addJob(sqlite, "a", "old_school_sedan", "in_progress", 1000, 5000);
    addJob(sqlite, "b", "south_cannon_coupe", "in_progress", 2000, 7000);

    expect((await getChopSummary("c1")).active).toMatchObject({ completesAt: 7000 });
  });

  it("falls back to a plain name for a vehicle that is no longer in the catalog", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite);
    addJob(sqlite, "j1", "retired_model", "in_progress", 1000, 5000);

    expect((await getChopSummary("c1")).active?.vehicle).toBe("Vehicle");
  });

  it("does not show another character's teardown", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite);
    insertCharacter(sqlite, { id: "c2", user_id: "other-player", name: "Other" });
    sqlite
      .prepare("INSERT INTO chop_jobs (id, character_id, vehicle_key, status, started_at, completes_at, estimated_payout, risk_snapshot) VALUES ('x','c2','old_school_sedan','in_progress',1,2,100,10)")
      .run();

    expect((await getChopSummary("c1")).active).toBeNull();
  });
});
