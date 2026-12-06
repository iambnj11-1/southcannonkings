import { env } from "cloudflare:workers";
import { OG_INJURY_MS } from "@/server/catalog/ogs";
import {
  RAID_CAR_DAMAGE,
  RAID_CAR_MIN_CONDITION,
  RAID_MAX_ROLLS,
  RAID_MIN_CASH,
  RAID_MIN_LEVEL,
  RAID_WINDOW_MS,
  type RaidOutcome,
} from "@/server/catalog/raids";
import { getPlayerBonuses } from "@/server/engine/bonuses";
import { getCrew } from "@/server/engine/crew";
import { getCrib } from "@/server/engine/crib";
import {
  crewBonuses,
  isHealthy,
  raidChance,
  raidLoss,
  raidLossPercent,
  raidMargin,
  raidOutcome,
  raidPower,
  totalDefense,
  type CrewMember,
} from "@/server/engine/crib-math";
import { getCars } from "@/server/engine/garage";
import { randomPercent } from "@/server/engine/heat";
import type { RaidReport } from "@/server/engine/raid-report";

interface RaidDatabase {
  prepare(query: string): {
    bind(...values: unknown[]): {
      first<T = Record<string, unknown>>(column?: string): Promise<T | null>;
      all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
    };
  };
  batch<T = unknown>(statements: unknown[]): Promise<T[]>;
}

const db = () => (env as unknown as { DB: RaidDatabase }).DB;

/**
 * Checks for raids when a character loads. One roll per full 3-hour window since the last check,
 * at most 3 rolls. The first check only starts the clock. Everything a raid changes goes in one
 * batch with the clock move, and each window has a fixed report id: if two pages load at once,
 * the second batch hits a duplicate id and rolls back, so a window can never raid you twice.
 */
export async function resolveRaids(row: Record<string, unknown>, now = Date.now()): Promise<Record<string, unknown>> {
  const database = db();
  const characterId = String(row.id);
  const last = Number(row.last_raid_check_at ?? 0);

  if (!last) {
    await database
      .batch([database.prepare("UPDATE characters SET last_raid_check_at = ? WHERE id = ? AND last_raid_check_at = 0").bind(now, characterId)]);
    return { ...row, last_raid_check_at: now };
  }
  const windows = Math.floor((now - last) / RAID_WINDOW_MS);
  if (windows < 1) return row;

  const newLast = last + windows * RAID_WINDOW_MS;
  const rolls = Math.min(windows, RAID_MAX_ROLLS);

  const [crib, crew, bonuses, cars] = await Promise.all([
    getCrib(characterId),
    getCrew(characterId),
    getPlayerBonuses(characterId),
    getCars(characterId),
  ]);
  const activeCar = cars.find((car) => car.isActive);
  const level = Number(row.level);
  const heat = Number(row.heat ?? 0);

  let cash = Number(row.cash);
  let carCondition = activeCar?.condition ?? 0;
  const crewState: CrewMember[] = crew.map((member) => ({ ...member }));
  // Step one parks the clock at -1, but only if nobody else moved it. Every later statement only applies
  // while that marker is there, and the last statement sets the real time. A batch is one transaction,
  // so the marker exists only if this very batch won: a page load that lost the race changes nothing.
  const marker = "EXISTS (SELECT 1 FROM characters WHERE id = ? AND last_raid_check_at = -1)";
  const statements: unknown[] = [
    database.prepare("UPDATE characters SET last_raid_check_at = -1 WHERE id = ? AND last_raid_check_at = ?").bind(characterId, last),
  ];

  for (let k = windows - rolls + 1; k <= windows; k++) {
    const windowTime = last + k * RAID_WINDOW_MS;
    if (level < RAID_MIN_LEVEL || cash < RAID_MIN_CASH) continue;

    const { lookout, muscle } = crewBonuses(crewState, now);
    const chance = raidChance({ heat, cashOnHand: cash, lookout });
    if (randomPercent() >= chance) continue;

    const defense = totalDefense({ security: crib.security, muscle, armor: bonuses.defense });
    const power = raidPower({ level, heat, cashOnHand: cash });
    const outcome = raidOutcome(raidMargin(defense, power, randomPercent()));
    const loss = outcome === "held" ? 0 : raidLoss(cash, raidLossPercent(outcome, randomPercent()));
    cash -= loss;

    let carDamage = 0;
    let hurtOg: string | null = null;
    if (outcome === "bad") {
      if (activeCar && carCondition > RAID_CAR_MIN_CONDITION) {
        carDamage = Math.min(RAID_CAR_DAMAGE, carCondition - RAID_CAR_MIN_CONDITION);
        carCondition -= carDamage;
      }
      const healthy = crewState.filter((member) => isHealthy(member, now));
      const pickRoll = randomPercent();
      if (healthy.length > 0) {
        const victim = healthy[Math.floor((pickRoll * healthy.length) / 100)];
        victim.injuredUntil = now + OG_INJURY_MS;
        hurtOg = victim.key;
      }
    }

    const id = `raid:${characterId}:${windowTime}`;
    statements.push(
      database
        .prepare(
          `INSERT INTO raid_reports (id, character_id, occurred_at, outcome, cash_lost, car_damage, og_key, defense, power, seen)
           SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, 0 WHERE ${marker}`,
        )
        .bind(id, characterId, windowTime, outcome, loss, carDamage, hurtOg, defense, power, characterId),
    );
    if (loss > 0) {
      statements.push(
        database.prepare("UPDATE characters SET cash = cash - MIN(cash, ?) WHERE id = ? AND last_raid_check_at = -1").bind(loss, characterId),
      );
      statements.push(
        database
          .prepare(
            `INSERT INTO activity_logs (id, character_id, category, summary, cash_delta, xp_delta, created_at)
             SELECT ?, ?, 'raid', ?, ?, 0, ? WHERE ${marker}`,
          )
          .bind(crypto.randomUUID(), characterId, outcome === "bad" ? "A raid hit the crib hard." : "A raid hit the crib.", -loss, windowTime, characterId),
      );
    }
    if (carDamage > 0 && activeCar) {
      statements.push(
        database
          .prepare(`UPDATE character_cars SET condition = MAX(?, condition - ?) WHERE id = ? AND ${marker}`)
          .bind(RAID_CAR_MIN_CONDITION, carDamage, activeCar.id, characterId),
      );
    }
    if (hurtOg) {
      statements.push(
        database
          .prepare(
            `UPDATE character_ogs SET injured_until = ?
             WHERE character_id = ? AND og_key = ? AND (injured_until IS NULL OR injured_until <= ?) AND ${marker}`,
          )
          .bind(now + OG_INJURY_MS, characterId, hurtOg, now, characterId),
      );
    }
  }

  statements.push(
    database.prepare("UPDATE characters SET last_raid_check_at = ? WHERE id = ? AND last_raid_check_at = -1").bind(newLast, characterId),
  );
  // If another page load moved the clock first, the marker never appears and nothing above applied.
  await database.batch(statements);
  const fresh = await database.prepare("SELECT * FROM characters WHERE id = ?").bind(characterId).first<Record<string, unknown>>();
  return fresh ?? row;
}

export async function getUnseenReports(characterId: string): Promise<RaidReport[]> {
  const { results } = await db()
    .prepare(
      "SELECT id, occurred_at, outcome, cash_lost, car_damage, og_key, defense, power FROM raid_reports WHERE character_id = ? AND seen = 0 ORDER BY occurred_at ASC",
    )
    .bind(characterId)
    .all<{
      id: string;
      occurred_at: number;
      outcome: RaidOutcome;
      cash_lost: number;
      car_damage: number;
      og_key: string | null;
      defense: number;
      power: number;
    }>();
  return results.map((row) => ({
    id: row.id,
    occurredAt: Number(row.occurred_at),
    outcome: row.outcome,
    cashLost: Number(row.cash_lost),
    carDamage: Number(row.car_damage),
    ogKey: row.og_key,
    defense: Number(row.defense),
    power: Number(row.power),
  }));
}

export async function markReportsSeen(characterId: string) {
  await db().batch([db().prepare("UPDATE raid_reports SET seen = 1 WHERE character_id = ? AND seen = 0").bind(characterId)]);
  return { ok: true as const };
}
